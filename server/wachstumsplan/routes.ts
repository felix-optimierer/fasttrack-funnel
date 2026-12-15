import { Router, type Express, type Request, type Response } from "express";
import { z } from "zod";
import {
  growthAnswersSchema,
  growthContactSchema,
  growthTrackingSchema,
} from "../../shared/wachstumsplan";
import { validateAndNormalizePhone } from "../leads/automation";
import { normalizePublicWebsite } from "./crawl";
import {
  createGrowthSession,
  getGrowthRow,
  growthPool,
  patchGrowthRow,
  purgeExpiredGrowthRows,
  saveGrowthSubmission,
} from "./store";
import { resumeGrowthWork, statusFromRow } from "./workflow";
import { callbackAuthorized, deliveryAdapterConfigured } from "./delivery";

let globalStartWindow = { count: 0, until: 0 };
const limits = new Map<string, { count: number; until: number }>();
function rate(
  req: Request,
  res: Response,
  key: string,
  max: number,
  milliseconds: number
) {
  const now = Date.now();
  if (limits.size > 2000)
    for (const [k, v] of Array.from(limits.entries()))
      if (v.until < now) limits.delete(k);
  const identity = `${key}:${req.socket.remoteAddress}:${String(
    req.headers["x-forwarded-for"] ?? ""
  )
    .split(",")[0]
    .trim()}`;
  const old = limits.get(identity);
  const entry =
    old && old.until > now ? old : { count: 0, until: now + milliseconds };
  entry.count++;
  limits.set(identity, entry);
  if (entry.count > max) {
    res
      .status(429)
      .json({ error: "Bitte warte kurz, bevor du es erneut versuchst." });
    return false;
  }
  return true;
}
function bearer(req: Request) {
  const value = req.headers.authorization;
  return value?.startsWith("Bearer ") && /^[a-f0-9]{64}$/.test(value.slice(7))
    ? value.slice(7)
    : null;
}
async function authorized(req: Request, res: Response) {
  const token = bearer(req);
  const id = String(req.params.id);
  if (!token || !/^[a-f0-9]{32}$/.test(id)) {
    res
      .status(404)
      .json({ error: "Dieser private Planlink ist nicht gültig." });
    return null;
  }
  const row = await getGrowthRow(id, token);
  if (!row) {
    res
      .status(404)
      .json({
        error: "Dieser private Planlink ist nicht gültig oder abgelaufen.",
      });
    return null;
  }
  return { row, token, id };
}
function safeError(res: Response, error: unknown) {
  if (error instanceof z.ZodError) {
    res
      .status(400)
      .json({
        error: "Bitte prüfe deine Angaben.",
        issues: error.issues.map(i => ({
          path: i.path.join("."),
          message: i.message,
        })),
      });
    return;
  }
  const code = error instanceof Error ? error.message : "";
  if (code === "WEBSITE_CHANGED") {
    res
      .status(409)
      .json({
        error:
          "Deine Website wurde geändert. Bitte starte die Websiteanalyse für die neue Adresse.",
      });
    return;
  }
  if (code === "ALREADY_SUBMITTED") {
    res
      .status(409)
      .json({
        error:
          "Dieser Vorgang wurde bereits mit anderen Kontaktdaten abgeschlossen.",
      });
    return;
  }
  if (code === "NOT_FOUND") {
    res
      .status(404)
      .json({ error: "Dieser private Planlink ist nicht gültig." });
    return;
  }
  console.warn(
    "[Praxis-Wachstumsplan] Anfrage konnte nicht verarbeitet werden."
  );
  res
    .status(503)
    .json({
      error:
        "Deine Angaben konnten gerade nicht sicher verarbeitet werden. Bitte versuche es später erneut. Es wurde kein erfolgreicher Versand bestätigt.",
    });
}
export function registerGrowthRoutes(app: Express) {
  const r = Router();
  r.use((req, res, next) => {
    res.set({
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    });
    if (req.headers["sec-fetch-site"] === "cross-site") {
      res
        .status(403)
        .json({ error: "Bitte nutze das Formular auf unserer Website." });
      return;
    }
    if (Buffer.byteLength(JSON.stringify(req.body ?? {})) > 50000) {
      res.status(413).json({ error: "Deine Eingabe ist zu lang." });
      return;
    }
    next();
  });
  r.post("/start", async (req, res) => {
    if (!rate(req, res, "start", 8, 30 * 60 * 1000)) return;
    if (globalStartWindow.until < Date.now())
      globalStartWindow = { count: 0, until: Date.now() + 30 * 60 * 1000 };
    if (++globalStartWindow.count > 60) {
      res
        .status(429)
        .json({
          error:
            "Die Analyse ist gerade stark ausgelastet. Bitte versuche es später erneut.",
        });
      return;
    }
    try {
      const input = z
        .object({ website: z.string().trim().min(3).max(1000) })
        .parse(req.body);
      let website: string;
      try {
        website = normalizePublicWebsite(input.website);
      } catch {
        res
          .status(400)
          .json({
            error:
              "Bitte gib eine gültige öffentliche Praxis-Website an (https://…).",
          });
        return;
      }
      const session = await createGrowthSession(website);
      res.status(201).json(session);
      resumeGrowthWork(session.id, session.accessToken);
      void purgeExpiredGrowthRows().catch(() => {});
    } catch (e) {
      safeError(res, e);
    }
  });
  r.get("/:id/status", async (req, res) => {
    if (!rate(req, res, "status", 150, 60000)) return;
    try {
      const current = await authorized(req, res);
      if (!current) return;
      res.json(statusFromRow(current.row, current.token));
      const row = current.row;
      if (
        ["pending", "running"].includes(row.crawl_status) ||
        row.plan_status === "generating" ||
        (row.plan_status === "ready" &&
          (["not_requested", "pending"].includes(row.delivery_status) ||
            (row.delivery_status === "not_configured" &&
              deliveryAdapterConfigured()))) ||
        (row.plan_status === "ready" && row.crm_status === "not_requested")
      )
        resumeGrowthWork(current.id, current.token);
    } catch (e) {
      safeError(res, e);
    }
  });
  r.post("/:id/submit", async (req, res) => {
    if (!rate(req, res, "submit", 20, 60000)) return;
    try {
      const current = await authorized(req, res);
      if (!current) return;
      const input = z
        .object({
          answers: growthAnswersSchema,
          contact: growthContactSchema,
          tracking: growthTrackingSchema.optional(),
        })
        .parse(req.body);
      const phone = validateAndNormalizePhone(input.contact.phone);
      if (!phone.isValid) {
        res
          .status(400)
          .json({
            error:
              "Bitte gib eine gültige WhatsApp-Telefonnummer inklusive Vorwahl an.",
          });
        return;
      }
      input.contact.phone = phone.normalized;
      input.contact.email = input.contact.email.trim().toLowerCase();
      input.answers.website = normalizePublicWebsite(input.answers.website);
      await saveGrowthSubmission(
        current.id,
        current.token,
        input.answers,
        input.contact,
        input.tracking ?? {}
      );
      const row = await getGrowthRow(current.id, current.token);
      if (!row) throw new Error("NOT_FOUND");
      res.status(202).json(statusFromRow(row, current.token));
      resumeGrowthWork(current.id, current.token);
    } catch (e) {
      safeError(res, e);
    }
  });
  r.post("/:id/retry", async (req, res) => {
    if (!rate(req, res, "retry", 5, 60000)) return;
    try {
      const current = await authorized(req, res);
      if (!current) return;
      const row = current.row;
      if (row.plan_status === "failed")
        await patchGrowthRow(current.id, { plan_status: "generating" });
      else if (!row.lead_id && row.crawl_status === "failed")
        await patchGrowthRow(current.id, { crawl_status: "pending" });
      if (row.delivery_status === "failed")
        await patchGrowthRow(current.id, { delivery_status: "not_requested" });
      const updated = await getGrowthRow(current.id, current.token);
      if (!updated) throw new Error("NOT_FOUND");
      res.status(202).json(statusFromRow(updated, current.token));
      resumeGrowthWork(current.id, current.token);
    } catch (e) {
      safeError(res, e);
    }
  });
  r.post("/delivery-status", async (req, res) => {
    if (!callbackAuthorized(req.headers.authorization)) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    try {
      const input = z
        .object({
          id: z.string().regex(/^[a-f0-9]{32}$/),
          providerMessageId: z.string().min(1).max(255),
          status: z.enum(["accepted", "delivered", "failed"]),
        })
        .parse(req.body);
      // Authenticate operator callback and correlate message identity; delivery is monotonic.
      const [result] = await growthPool().execute<any>(
        "UPDATE praxis_wachstumsplans SET delivery_status=?,provider_message_id=COALESCE(provider_message_id,?) WHERE id=? AND expires_at>NOW() AND delivery_status IN ('pending','uncertain','accepted') AND (provider_message_id IS NULL OR provider_message_id=?)",
        [
          input.status,
          input.providerMessageId,
          input.id,
          input.providerMessageId,
        ]
      );
      res.json({ success: true, updated: result.affectedRows === 1 });
    } catch (e) {
      safeError(res, e);
    }
  });
  app.use("/api/wachstumsplan", r);
}
