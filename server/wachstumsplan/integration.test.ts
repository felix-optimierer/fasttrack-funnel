import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import {
  EMPTY_GROWTH_ANSWERS,
  type GrowthSession,
} from "../../shared/wachstumsplan";
vi.mock("./crawl", async () => {
  const actual = await vi.importActual<typeof import("./crawl")>("./crawl");
  return {
    ...actual,
    crawlPracticeWebsite: vi.fn(async (website: string) => ({
      website,
      pages: [{ url: website, title: "Testpraxis" }],
      facts: [],
      services: ["Physiotherapie"],
      decisionMakers: [],
      teamObserved: null,
      reviews: null,
      visibility: { google: "Nicht gemessen", ai: "Nicht gemessen" },
      notes: [],
    })),
  };
});
vi.mock("./google", () => ({ enrichGoogleProfile: vi.fn(async a => a) }));
vi.mock("./explanation", () => ({
  addGrowthExplanation: vi.fn(async p => ({
    ...p,
    aiSummary: "Isolierte Test-Erklärung.",
  })),
}));
vi.mock("../leads/automation", async () => {
  const actual = await vi.importActual<typeof import("../leads/automation")>(
    "../leads/automation"
  );
  return {
    ...actual,
    processLeadAutomation: vi.fn(async () => ({
      salesSuite: { success: true },
      klicktipp: { success: false, skipped: true },
      makeWebhook: { success: false, skipped: true },
    })),
  };
});
import { registerGrowthRoutes } from "./routes";
import {
  closeGrowthPool,
  getGrowthRow,
  growthPool,
  hashToken,
  purgeExpiredGrowthRows,
} from "./store";
import { processLeadAutomation } from "../leads/automation";

const suite = process.env.GROWTH_SQL_TEST === "1" ? describe : describe.skip;
suite("Praxis-Wachstumsplan – isolated real HTTP and SQL", () => {
  let server: Server;
  let base: string;
  let session: GrowthSession;
  beforeAll(async () => {
    const dbUrl = new URL(process.env.DATABASE_URL!);
    if (
      dbUrl.hostname !== "127.0.0.1" ||
      dbUrl.port !== "33316" ||
      dbUrl.pathname !== "/growth_test"
    )
      throw new Error(
        "Refusing integration tests against a non-isolated database"
      );
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_WEBHOOK", "");
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", "");
    await growthPool().query(
      readFileSync(
        new URL(
          "../../drizzle/migrations/0009_praxis_wachstumsplan.sql",
          import.meta.url
        ),
        "utf8"
      )
    );
    await growthPool().query(
      readFileSync(new URL("./test-leads-schema.sql", import.meta.url), "utf8")
    );
    await growthPool().query("DELETE FROM praxis_wachstumsplans");
    await growthPool().query("DELETE FROM leads");
    const app = express();
    app.use(express.json());
    registerGrowthRoutes(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(r => server.once("listening", r));
    base = `http://127.0.0.1:${(server.address() as any).port}/api/wachstumsplan`;
  });
  afterAll(async () => {
    await new Promise<void>(r => server.close(() => r()));
    await closeGrowthPool();
    vi.unstubAllEnvs();
  });
  const headers = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${session.accessToken}`,
  });
  const answers = {
    ...EMPTY_GROWTH_ANSWERS,
    practiceName: "Isolierte Testpraxis",
    location: "Testort",
    website: "https://example.org/",
    developmentTime: "1-2" as const,
  };
  const contact = {
    name: "Isolierter Test",
    email: "growth-test@example.test",
    phone: "01791234567",
    whatsappConsent: true,
    followupConsent: false,
  };
  it("starts persistent crawling early, stores only a token hash, and protects status", async () => {
    const r = await fetch(`${base}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ website: "https://example.org" }),
    });
    expect(r.status).toBe(201);
    session = await r.json();
    expect(session.id).toMatch(/^[a-f0-9]{32}$/);
    const row = await getGrowthRow(session.id, session.accessToken);
    expect(row?.token_hash).toBe(hashToken(session.accessToken));
    expect(JSON.stringify(row)).not.toContain(session.accessToken);
    const unauthorized = await fetch(`${base}/${session.id}/status`);
    expect(unauthorized.status).toBe(404);
    const wrong = await fetch(`${base}/${session.id}/status`, {
      headers: { Authorization: `Bearer ${"a".repeat(64)}` },
    });
    expect(wrong.status).toBe(404);
    for (let i = 0; i < 50; i++) {
      const state = await (
        await fetch(`${base}/${session.id}/status`, { headers: headers() })
      ).json();
      if (state.crawlStatus === "ready") break;
      await new Promise(r => setTimeout(r, 10));
    }
    const state = await (
      await fetch(`${base}/${session.id}/status`, { headers: headers() })
    ).json();
    expect(state.crawlStatus).toBe("ready");
    expect(state.planStatus).toBe("draft");
    expect(state).not.toHaveProperty("contact");
    expect(state).not.toHaveProperty("answers");
  });
  it("rejects missing required WhatsApp and inconsistent work hours without creating leads", async () => {
    const noPhone = await fetch(`${base}/${session.id}/submit`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ answers, contact: { ...contact, phone: "" } }),
    });
    expect(noPhone.status).toBe(400);
    const invalidHours = await fetch(`${base}/${session.id}/submit`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        answers: { ...answers, ownerTreatmentHours: 40, ownerWorkHours: 30 },
        contact,
      }),
    });
    expect(invalidHours.status).toBe(400);
    const [counts] = await growthPool().query<any[]>(
      "SELECT COUNT(*) count FROM leads"
    );
    expect(counts[0].count).toBe(0);
  });
  it("atomically stores one source-tagged lead, creates a real plan, and never claims WhatsApp delivery", async () => {
    const payload = JSON.stringify({
      answers,
      contact,
      tracking: { utmSource: "isolated-test", utmCampaign: "growth" },
    });
    const [a, b] = await Promise.all([
      fetch(`${base}/${session.id}/submit`, {
        method: "POST",
        headers: headers(),
        body: payload,
      }),
      fetch(`${base}/${session.id}/submit`, {
        method: "POST",
        headers: headers(),
        body: payload,
      }),
    ]);
    expect(a.status).toBe(202);
    expect(b.status).toBe(202);
    let state: any;
    for (let i = 0; i < 100; i++) {
      state = await (
        await fetch(`${base}/${session.id}/status`, { headers: headers() })
      ).json();
      const row = await getGrowthRow(session.id, session.accessToken);
      if (
        state.planStatus === "ready" &&
        state.deliveryStatus === "not_configured" &&
        row?.crm_status === "sent"
      )
        break;
      await new Promise(r => setTimeout(r, 10));
    }
    expect(state.planStatus).toBe("ready");
    expect(state.plan.levers).toHaveLength(3);
    expect(state.plan.weeks).toHaveLength(4);
    expect(state.deliveryStatus).toBe("not_configured");
    expect(state.message).toContain("noch nicht eingerichtet");
    expect(state.whatsappChatUrl).toContain("wa.me/491791653801");
    const [rows] = await growthPool().query<any[]>("SELECT * FROM leads");
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe("praxis-wachstumsplan");
    expect(rows[0].phone).toBe("+491791234567");
    expect(rows[0].utmSource).toBe("isolated-test");
    expect(processLeadAutomation).toHaveBeenCalledTimes(1);
    expect(
      vi.mocked(processLeadAutomation).mock.calls[0][0].contextNote
    ).toContain("weiterer Kontakt gewünscht: nein");
  });
  it("retry and repeated submit do not create a second lead or restart confirmed generation", async () => {
    const repeat = await fetch(`${base}/${session.id}/submit`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ answers, contact }),
    });
    expect(repeat.status).toBe(202);
    const retry = await fetch(`${base}/${session.id}/retry`, {
      method: "POST",
      headers: headers(),
      body: "{}",
    });
    expect(retry.status).toBe(202);
    const [counts] = await growthPool().query<any[]>(
      "SELECT COUNT(*) count FROM leads"
    );
    expect(counts[0].count).toBe(1);
    const denied = await fetch(`${base}/delivery-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: session.id,
        providerMessageId: "fake",
        status: "delivered",
      }),
    });
    expect(denied.status).toBe(401);
  });
  it("correlates authenticated callbacks and never downgrades a delivered message", async () => {
    const secret = "isolated-callback-secret-12345678901234567890";
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", secret);
    await growthPool().execute(
      "UPDATE praxis_wachstumsplans SET delivery_status='pending' WHERE id=?",
      [session.id]
    );
    const callback = async (
      status: string,
      providerMessageId = "isolated-provider"
    ) =>
      (
        await fetch(`${base}/delivery-status`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${secret}`,
          },
          body: JSON.stringify({ id: session.id, status, providerMessageId }),
        })
      ).json();
    expect((await callback("accepted")).updated).toBe(true);
    expect((await callback("delivered", "wrong-provider")).updated).toBe(false);
    expect((await callback("delivered")).updated).toBe(true);
    expect((await callback("accepted")).updated).toBe(false);
    expect(
      (await getGrowthRow(session.id, session.accessToken))?.delivery_status
    ).toBe("delivered");
  });
  it("expiry removes only resource data and preserves existing funnel leads", async () => {
    await growthPool().query(
      "UPDATE praxis_wachstumsplans SET expires_at=DATE_SUB(NOW(),INTERVAL 1 DAY) WHERE id=?",
      [session.id]
    );
    await purgeExpiredGrowthRows();
    expect(await getGrowthRow(session.id, session.accessToken)).toBeNull();
    const [counts] = await growthPool().query<any[]>(
      "SELECT COUNT(*) count FROM leads"
    );
    expect(counts[0].count).toBe(1);
  });
});
