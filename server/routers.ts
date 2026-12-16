import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  CHANNELS,
  bulkImportAdSpend,
  checkDuplicate,
  deleteLead,
  deleteLeadsBulk,
  fireChannelWebhook,
  fireWebhook,
  getAllWebhooks,
  getChannelSeries,
  getDailySeries,
  getDistinctUtmValues,
  getFunnelStatsByChannel,
  getLeadById,
  getSetting,
  getStats,
  getUtmPivot,
  getWebhookByChannel,
  insertAppointment,
  insertLead,
  insertPageView,
  listAdSpend,
  listLeads,
  listLeadsEnhanced,
  markLeadAsDuplicate,
  setAdSpend,
  setSetting,
  setWebhookByChannel,
  updateLeadCrmStatus,
  updateLeadNotes,
  updateLeadWebhookStatus,
  getFullFunnelStats,
  type Period,
} from "./funnel-db";
import {
  ADMIN_COOKIE,
  createAdminToken,
  isAdminRequest,
  validateAdminCredentials,
} from "./admin-auth";
import { notifyOwner } from "./_core/notification";
import { testoptimiererRouter } from "./testoptimierer/router";
import { processLeadAutomation, type FunnelType } from "./leads/automation";
import { growthAdminSummary } from "./wachstumsplan/store";
import { and, eq, gte, lt, inArray, sql } from "drizzle-orm";
import { getDb } from "./db";
import { pageViews } from "../drizzle/schema";
import {
  GROWTH_QUIZ_PAGES, GROWTH_QUIZ_PAGE_PREFIX, GROWTH_QUIZ_QUESTION_IDS,
  GROWTH_QUIZ_VISITOR_PATTERN, growthQuizPage, growthQuizStoragePage,
  isGrowthQuizPage, isGrowthQuizTrackingHost, type GrowthQuizQuestionId,
} from "@shared/growthQuizTracking";

const legacyTrackingPageSchema = z.enum([
  "home", "vsl", "termin", "webseite-termin", "ki-report-termin", "exit-plan-termin",
  "exit-plan", "ki-report", "traumwebseite", "danke-ki-report", "danke-exit-plan",
  "selbstzahler", "danke-selbstzahler", "praxis-wachstumsplan",
  "praxis-wachstumsplan-start", "danke-praxis-wachstumsplan",
]);
const growthQuizTrackingInput = z.object({
  page: z.enum(GROWTH_QUIZ_PAGES as [typeof GROWTH_QUIZ_PAGES[number], ...typeof GROWTH_QUIZ_PAGES[number][]]),
  visitorId: z.string().regex(GROWTH_QUIZ_VISITOR_PATTERN),
}).strict();
const legacyTrackingInput = z.object({
  page: legacyTrackingPageSchema,
  visitorId: z.string().max(64).optional(),
  utmSource: z.string().max(255).optional(), utmMedium: z.string().max(255).optional(),
  utmCampaign: z.string().max(255).optional(), utmTerm: z.string().max(255).optional(),
  utmContent: z.string().max(255).optional(), referrer: z.string().max(2048).optional(),
});

const growthQuizDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Ungültiges Datum.");
const growthQuizRangeSchema = z.object({ startDate: growthQuizDateSchema, endDate: growthQuizDateSchema })
  .strict().refine(({ startDate, endDate }) => {
    const span = Date.parse(endDate) - Date.parse(startDate);
    return span >= 0 && span < 90 * 24 * 60 * 60 * 1000;
  }, "Bitte einen Zeitraum von höchstens 90 Tagen wählen.");

/** Read-only aggregates; no answers, lead joins, visitor identifiers or contact data are returned. */
async function getGrowthQuizCounts(input: z.infer<typeof growthQuizRangeSchema>) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Statistik gerade nicht verfügbar." });
  const start = new Date(`${input.startDate}T00:00:00Z`);
  const endExclusive = new Date(Date.parse(`${input.endDate}T00:00:00Z`) + 24 * 60 * 60 * 1000);
  const storagePages = GROWTH_QUIZ_QUESTION_IDS.map(growthQuizStoragePage);
  const conditions = and(gte(pageViews.createdAt, start), lt(pageViews.createdAt, endExclusive), inArray(pageViews.page, storagePages));
  const rows = await db.select({
    page: pageViews.page, views: sql<number>`count(*)`,
    visitors: sql<number>`count(distinct ${pageViews.visitorId})`,
  }).from(pageViews).where(conditions).groupBy(pageViews.page);
  const lastViews = db.select({ id: sql<number>`max(${pageViews.id})`.as("last_id") })
    .from(pageViews).where(and(conditions, sql`${pageViews.visitorId} is not null`))
    .groupBy(pageViews.visitorId).as("last_quiz_views");
  const lastRows = await db.select({ page: pageViews.page, visitors: sql<number>`count(*)` })
    .from(pageViews).innerJoin(lastViews, eq(pageViews.id, lastViews.id)).groupBy(pageViews.page);
  return {
    ...input, timeZone: "UTC" as const,
    // Last observed question is a drop-off signal, not proof of abandonment or completion.
    questions: GROWTH_QUIZ_QUESTION_IDS.map(questionId => {
      const stored = growthQuizStoragePage(questionId);
      const row = rows.find(row => row.page === stored);
      const last = lastRows.find(row => row.page === stored);
      return { questionId, page: growthQuizPage(questionId)!, views: Number(row?.views ?? 0),
        visitors: Number(row?.visitors ?? 0), lastQuestionVisitors: Number(last?.visitors ?? 0) };
    }),
  };
}

const periodSchema = z.enum(["day", "week", "month"]);
const dateRangeSchema = z.object({ startDate: z.string(), endDate: z.string() });
const channelSchema = z.enum(CHANNELS);
// Ad-spend entry remains limited to the existing paid channels in V1.
const adSpendChannelSchema = z.enum(["ki-report", "exit-plan", "traumwebseite"]);

async function assertAdmin(req: any) {
  const ok = await isAdminRequest(req);
  if (!ok) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Admin-Login erforderlich." });
  }
}

/** IP-Adresse aus Request extrahieren. */
function getClientIp(req: any): string | null {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (forwarded) {
    const first = (typeof forwarded === "string" ? forwarded : forwarded[0]).split(",")[0].trim();
    return first || null;
  }
  return req.socket?.remoteAddress ?? req.ip ?? null;
}

export const appRouter = router({
  system: systemRouter,
  testoptimierer: testoptimiererRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  /** Öffentliche Lead-Erfassung + Webhook-Versand (per Channel). */
  leads: router({
    create: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(255),
          email: z.string().email().max(320),
          phone: z.string().min(3).max(64),
          source: z.string().max(64).optional(),
          // UTM-Parameter (vom Frontend übergeben)
          utmSource: z.string().max(255).optional(),
          utmMedium: z.string().max(255).optional(),
          utmCampaign: z.string().max(255).optional(),
          utmTerm: z.string().max(255).optional(),
          utmContent: z.string().max(255).optional(),
          referrer: z.string().max(2048).optional(),
          fbclid: z.string().max(512).optional(),
          pageUrl: z.string().max(2048).optional(),
          device: z.string().max(32).optional(),
          browser: z.string().max(128).optional(),
          timeOnPageSeconds: z.number().int().min(0).optional(),
        }),
      )
      .mutation(async ({ input, ctx }) => {
        const source = input.source ?? "home";
        if (source === "praxis-wachstumsplan") throw new TRPCError({code: "BAD_REQUEST", message: "Bitte nutze den Praxis-Wachstumsplan-Fragebogen."});
        const ipAddress = getClientIp(ctx.req);
        const userAgent = ctx.req.headers?.["user-agent"] ?? null;

        // Deduplizierung: gleiche E-Mail innerhalb 2 Minuten = Duplikat
        const isDuplicate = await checkDuplicate(input.email);

        const id = await insertLead({
          isDuplicate,
          name: input.name,
          email: input.email,
          phone: input.phone,
          source,
          webhookStatus: "pending",
          utmSource: input.utmSource ?? null,
          utmMedium: input.utmMedium ?? null,
          utmCampaign: input.utmCampaign ?? null,
          utmTerm: input.utmTerm ?? null,
          utmContent: input.utmContent ?? null,
          referrer: input.referrer ?? null,
          fbclid: input.fbclid ?? null,
          pageUrl: input.pageUrl ?? null,
          device: input.device ?? null,
          browser: input.browser ?? null,
          ipAddress,
          userAgent,
          timeOnPageSeconds: input.timeOnPageSeconds ?? null,
          crmStatus: "new",
        });

        if (id === null) {
          // No confirmed insert means no success, forwarding, or follow-up automation.
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Deine Anfrage konnte gerade nicht gespeichert werden. Bitte versuche es später erneut.",
          });
        }

        const payload = {
          event: "new_lead",
          id,
          name: input.name,
          email: input.email,
          phone: input.phone,
          source,
          utmSource: input.utmSource,
          utmMedium: input.utmMedium,
          utmCampaign: input.utmCampaign,
          createdAt: new Date().toISOString(),
        };

        const status = await fireChannelWebhook(source, payload);
        if (id) await updateLeadWebhookStatus(id, status);

        notifyOwner({
          title: "Neuer Lead im Fast-Track Funnel",
          content: `${input.name} · ${input.email} · ${input.phone} (Quelle: ${source})`,
        }).catch(() => {});

        // Skip automation pipeline for duplicates
        if (isDuplicate) {
          console.log(`[LeadAutomation] DUPLICATE skipped: ${input.email} (${source})`);
          return { success: true, id, isDuplicate: true } as const;
        }

        // ─── Lead Automation Pipeline (KlickTipp, Google Sheets, SalesSuite, Slack) ───
        // Parse first/last name from the full name
        const nameParts = input.name.trim().split(/\s+/);
        const firstName = nameParts[0] || input.name;
        const lastName = nameParts.slice(1).join(" ") || "";

        // Map source to funnel type
        const funnelMap: Record<string, FunnelType> = {
          "ki-report": "ki-report",
          "exit-plan": "exit-plan",
          "traumwebseite": "traumwebseite",
          "selbstzahler": "selbstzahler",
          "home": "traumwebseite",
        };
        const funnel = Object.hasOwn(funnelMap, source) ? funnelMap[source] : undefined;
        if (!funnel) {
          // Keep the stored/webhook source, but never route an unknown funnel to another offer.
          console.warn("[LeadAutomation] Unknown source; funnel automation skipped.");
          return { success: true, id } as const;
        }

        // Fire-and-forget: run automation pipeline in background
        processLeadAutomation({
          firstName,
          lastName,
          email: input.email,
          phone: input.phone,
          funnel,
          source,
          utmSource: input.utmSource,
          utmMedium: input.utmMedium,
          utmCampaign: input.utmCampaign,
          utmContent: input.utmContent,
          utmTerm: input.utmTerm,
          referrer: input.referrer,
          fbclid: input.fbclid,
          pageUrl: input.pageUrl,
          device: input.device,
          browser: input.browser,
          ipAddress: ipAddress ?? undefined,
          userAgent: userAgent ?? undefined,
        }).then((result) => {
          console.log(`[LeadAutomation] ${input.email} (${funnel}):`, JSON.stringify(result));
        }).catch((err) => {
          console.error(`[LeadAutomation] ${input.email} failed:`, err.message);
        });

        return { success: true, id } as const;
      }),
  }),

  /** Öffentliches Besucher-Tracking. */
  tracking: router({
    pageView: publicProcedure
      .input(z.union([growthQuizTrackingInput, legacyTrackingInput]))
      .mutation(async ({ input, ctx }) => {
        if (isGrowthQuizPage(input.page)) {
          const hostname = ctx.req.hostname ?? ctx.req.headers?.host?.split(":")[0];
          if (!isGrowthQuizTrackingHost(hostname)) return { success: true } as const;
          // All metadata columns remain null. Never read/store IP, user agent, referrer or UTM here.
          const questionId = input.page.slice(GROWTH_QUIZ_PAGE_PREFIX.length) as GrowthQuizQuestionId;
          await insertPageView({ page: growthQuizStoragePage(questionId), visitorId: input.visitorId,
            utmSource: null, utmMedium: null, utmCampaign: null, utmTerm: null,
            utmContent: null, referrer: null, ipAddress: null, userAgent: null });
          return { success: true } as const;
        }
        const legacy = input as z.infer<typeof legacyTrackingInput>;
        const ipAddress = getClientIp(ctx.req);
        const userAgent = ctx.req.headers?.["user-agent"] ?? null;

        await insertPageView({
          page: legacy.page,
          visitorId: legacy.visitorId ?? null,
          utmSource: legacy.utmSource ?? null,
          utmMedium: legacy.utmMedium ?? null,
          utmCampaign: legacy.utmCampaign ?? null,
          utmTerm: legacy.utmTerm ?? null,
          utmContent: legacy.utmContent ?? null,
          referrer: legacy.referrer ?? null,
          ipAddress,
          userAgent,
        });
        return { success: true } as const;
      }),
  }),

  /** Öffentlicher Endpoint für Calendly-Webhook. */
  appointments: router({
    create: publicProcedure
      .input(
        z.object({
          source: channelSchema,
          name: z.string().max(255).optional(),
          email: z.string().email().max(320).optional(),
          eventUri: z.string().max(512).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const id = await insertAppointment({
          source: input.source,
          name: input.name ?? null,
          email: input.email ?? null,
          eventUri: input.eventUri ?? null,
        });

        notifyOwner({
          title: "Neuer Termin gebucht",
          content: `${input.name ?? "Unbekannt"} · ${input.email ?? "-"} (Kanal: ${input.source})`,
        }).catch(() => {});

        return { success: true, id } as const;
      }),
  }),

  /** Admin-Bereich. */
  admin: router({
    login: publicProcedure
      .input(z.object({ email: z.string(), password: z.string() }))
      .mutation(async ({ input, ctx }) => {
        if (!validateAdminCredentials(input.email, input.password)) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "E-Mail oder Passwort falsch." });
        }
        const token = await createAdminToken(input.email);
        ctx.res.cookie(ADMIN_COOKIE, token, {
          httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 30 * 24 * 60 * 60 * 1000,
        });
        return { success: true } as const;
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(ADMIN_COOKIE, { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: -1 });
      return { success: true } as const;
    }),

    me: publicProcedure.query(async ({ ctx }) => {
      const ok = await isAdminRequest(ctx.req);
      return { isAdmin: ok } as const;
    }),

    // ─── Stats ────────────────────────────────────────────────────────────
    stats: publicProcedure
      .input(z.object({ period: periodSchema }))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        return getStats(input.period as Period);
      }),

    series: publicProcedure
      .input(z.object({ days: z.number().min(1).max(90) }))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        return getDailySeries(input.days);
      }),

    getGrowthQuizFunnelCounts: publicProcedure
      .input(growthQuizRangeSchema)
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        return getGrowthQuizCounts(input);
      }),

    // ─── Leads (legacy simple list) ─────────────────────────────────────
    leads: publicProcedure.query(async ({ ctx }) => {
      await assertAdmin(ctx.req);
      return listLeads();
    }),

    // ─── Enhanced Leads (search, filter, pagination) ────────────────────
    leadsEnhanced: publicProcedure
      .input(z.object({
        search: z.string().optional(),
        source: z.string().optional(),
        crmStatus: z.string().optional(),
        utmSource: z.string().optional(),
        utmMedium: z.string().optional(),
        utmCampaign: z.string().optional(),
        limit: z.number().min(1).max(200).optional(),
        offset: z.number().min(0).optional(),
      }))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        return listLeadsEnhanced(input);
      }),

    // ─── Lead Detail ────────────────────────────────────────────────────
    leadDetail: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        const lead = await getLeadById(input.id);
        if (!lead) return null;
        const growthPlan = lead.source === "praxis-wachstumsplan" ? await growthAdminSummary(input.id) : null;
        return {...lead, growthPlan};
      }),

    // ─── CRM Status Update ──────────────────────────────────────────────
    updateCrmStatus: publicProcedure
      .input(z.object({
        id: z.number(),
        crmStatus: z.string().max(32),
      }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await updateLeadCrmStatus(input.id, input.crmStatus);
        return { success: true } as const;
      }),

    // ─── Lead Notes ─────────────────────────────────────────────────────
    updateNotes: publicProcedure
      .input(z.object({
        id: z.number(),
        notes: z.string().max(10000),
      }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await updateLeadNotes(input.id, input.notes);
        return { success: true } as const;
      }),

    // ─── Lead Delete (single) ────────────────────────────────────────────
    deleteLead: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await deleteLead(input.id);
        return { success: true } as const;
      }),

    // ─── Lead Delete (bulk) ─────────────────────────────────────────────
    deleteLeadsBulk: publicProcedure
      .input(z.object({ ids: z.array(z.number()).min(1).max(500) }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await deleteLeadsBulk(input.ids);
        return { success: true, deleted: input.ids.length } as const;
      }),

    // ─── UTM Pivot ──────────────────────────────────────────────────────
    utmPivot: publicProcedure
      .input(z.union([z.object({ period: periodSchema }), z.object({ startDate: z.string(), endDate: z.string() })]))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        if ("period" in input) {
          return getUtmPivot(input.period as Period);
        }
        return getUtmPivot({ startDate: input.startDate, endDate: input.endDate });
      }),

    // ─── Distinct UTM Values (for filter dropdowns) ─────────────────────
    utmValues: publicProcedure.query(async ({ ctx }) => {
      await assertAdmin(ctx.req);
      return getDistinctUtmValues();
    }),

    // ─── Per-Channel Funnel Stats ───────────────────────────────────────
    funnelStats: publicProcedure
      .input(z.union([z.object({ period: periodSchema }), z.object({ startDate: z.string(), endDate: z.string() })]))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        if ("period" in input) {
          return getFunnelStatsByChannel(input.period as Period);
        }
        return getFunnelStatsByChannel({ startDate: input.startDate, endDate: input.endDate });
      }),

    channelSeries: publicProcedure
      .input(z.union([z.object({ days: z.number().min(1).max(365) }), z.object({ startDate: z.string(), endDate: z.string() })]))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        if ("days" in input) {
          return getChannelSeries(input.days);
        }
        return getChannelSeries({ startDate: input.startDate, endDate: input.endDate });
      }),

    fullFunnelStats: publicProcedure
      .input(z.union([z.object({ period: periodSchema }), z.object({ startDate: z.string(), endDate: z.string() })]))
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        if ("period" in input) {
          return getFullFunnelStats(input.period as Period);
        }
        return getFullFunnelStats({ startDate: input.startDate, endDate: input.endDate });
      }),

    // ─── Webhooks ───────────────────────────────────────────────────────
    getWebhooks: publicProcedure.query(async ({ ctx }) => {
      await assertAdmin(ctx.req);
      return getAllWebhooks();
    }),

    getWebhook: publicProcedure
      .input(z.object({ channel: channelSchema }).optional())
      .query(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        if (input?.channel) {
          const wh = await getWebhookByChannel(input.channel);
          return { url: wh?.url ?? "", active: wh?.active ?? true };
        }
        const url = await getSetting("webhook_url");
        return { url: url ?? "", active: true };
      }),

    setWebhook: publicProcedure
      .input(z.object({ channel: channelSchema, url: z.string().max(2048), active: z.boolean().optional() }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await setWebhookByChannel(input.channel, input.url.trim(), input.active ?? true);
        return { success: true } as const;
      }),

    testWebhook: publicProcedure
      .input(z.object({ channel: channelSchema }).optional())
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        const payload = { event: "test", channel: input?.channel ?? "global", message: "Test-Webhook aus dem Fast-Track Admin-Dashboard", createdAt: new Date().toISOString() };
        if (input?.channel) {
          const status = await fireChannelWebhook(input.channel, payload);
          return { status } as const;
        }
        const status = await fireWebhook(payload);
        return { status } as const;
      }),

    // ─── Ad Spend ───────────────────────────────────────────────────────
    setAdSpend: publicProcedure
      .input(z.object({
        channel: adSpendChannelSchema,
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        amountCents: z.number().int().min(0),
        campaignName: z.string().max(255).optional(),
        notes: z.string().max(1000).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        await setAdSpend(input.channel, input.date, input.amountCents, input.campaignName, input.notes);
        return { success: true } as const;
      }),

    bulkAdSpend: publicProcedure
      .input(z.object({
        rows: z.array(z.object({
          channel: z.string().max(64),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          amountCents: z.number().int().min(0),
          campaignName: z.string().max(255).optional(),
          notes: z.string().max(1000).optional(),
        })),
      }))
      .mutation(async ({ input, ctx }) => {
        await assertAdmin(ctx.req);
        return bulkImportAdSpend(input.rows);
      }),

    listAdSpend: publicProcedure.query(async ({ ctx }) => {
      await assertAdmin(ctx.req);
      return listAdSpend();
    }),

    // ─── Meta Ads Refresh (calls Meta API directly) ────────────────
    refreshAdCosts: publicProcedure.mutation(async ({ ctx }) => {
      await assertAdmin(ctx.req);
      // The sync-ad-costs endpoint is designed to receive data from an AGENT cron
      // that fetches Meta API data via MCP. The button triggers that agent.
      // If no agent cron is configured, we return a helpful message.
      try {
        const { ENV } = await import("./_core/env");
        const baseUrl = ENV.forgeApiUrl?.endsWith("/") ? ENV.forgeApiUrl : `${ENV.forgeApiUrl}/`;

        // Try to find and trigger the ad-sync agent cron
        const listUrl = new URL("webdevtoken.v1.WebDevService/ListHeartbeatJobs", baseUrl).toString();
        const listResp = await fetch(listUrl, {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "connect-protocol-version": "1",
            authorization: `Bearer ${ENV.forgeApiKey}`,
          },
          body: JSON.stringify({}),
        });

        if (listResp.ok) {
          const listData = await listResp.json() as { jobs?: Array<{ taskUid: string; callbackPath: string; name: string }> };
          const adSyncJob = listData.jobs?.find((j) => j.callbackPath === "/api/scheduled/sync-ad-costs" || j.name?.includes("ad"));
          if (adSyncJob) {
            // Trigger the job manually
            const triggerUrl = new URL("webdevtoken.v1.WebDevService/TriggerHeartbeatJob", baseUrl).toString();
            const triggerResp = await fetch(triggerUrl, {
              method: "POST",
              headers: {
                accept: "application/json",
                "content-type": "application/json",
                "connect-protocol-version": "1",
                authorization: `Bearer ${ENV.forgeApiKey}`,
              },
              body: JSON.stringify({ taskUid: adSyncJob.taskUid }),
            });
            if (triggerResp.ok) {
              return { triggered: true, success: true, upserted: 0, message: "Sync-Job getriggert! Daten werden in 1-2 Min aktualisiert." } as const;
            }
          }
        }

        // No cron found - return message to user
        return { triggered: true, success: true, upserted: 0, message: "Ad-Kosten werden t\u00e4glich automatisch synchronisiert. F\u00fcr manuelle Aktualisierung bitte Manus beauftragen." } as const;
      } catch (err: any) {
        return { triggered: true, success: false, upserted: 0, message: `Fehler: ${err.message}` } as const;
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
