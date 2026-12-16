import { randomBytes } from "node:crypto";
import type {
  GrowthAnswers,
  GrowthContact,
  GrowthPlan,
  GrowthStatus,
  GrowthTracking,
  WebsiteAnalysis,
} from "../../shared/wachstumsplan";
import { crawlPracticeWebsite } from "./crawl";
import { buildGrowthPlan } from "./engine";
import { addGrowthExplanation } from "./explanation";
import { enrichGoogleProfile } from "./google";
import { enrichAnswersFromWebsite } from "./websiteAnswers";
import {
  deliverGrowthPlan,
  deliveryAdapterConfigured,
  growthWhatsAppChatUrl,
} from "./delivery";
import {
  claimGrowthWork,
  getGrowthRow,
  growthPool,
  jsonValue,
  patchGrowthRow,
  releaseGrowthWork,
  type GrowthRow,
} from "./store";
import { processLeadAutomation } from "../leads/automation";
let active = 0;
export function statusFromRow(row: GrowthRow, token: string): GrowthStatus {
  const plan = jsonValue<GrowthPlan>(row.plan_json);
  let message = row.lead_id
    ? "Deine Angaben sind gespeichert. Dein Praxis-Wachstumsplan wird erstellt."
    : "Die Websiteanalyse läuft. Du kannst die weiteren Fragen beantworten.";
  if (row.crawl_status === "failed" && !row.lead_id)
    message =
      "Die Website konnte nicht vollständig gelesen werden. Beantworte die weiteren Fragen; wir erstellen deinen Plan auf Basis deiner Angaben.";
  if (row.plan_status === "failed")
    message =
      "Die Erstellung wurde unterbrochen. Du kannst sie ohne erneute Anmeldung wiederholen.";
  if (row.plan_status === "ready") {
    const messages: Record<string, string> = {
      not_requested:
        "Dein Plan ist fertig und hier lesbar. Der WhatsApp-Versand wird vorbereitet.",
      not_configured:
        "Dein Plan ist fertig und hier lesbar. Der automatische WhatsApp-Versand ist noch nicht eingerichtet. Über den grünen Button kannst du den Plan direkt mit unserem Team im WhatsApp-Chat teilen.",
      pending: "Dein Plan ist fertig. Deine WhatsApp-Anfrage wird verarbeitet.",
      accepted:
        "Dein Plan ist fertig. Der WhatsApp-Anbieter hat den Versand angenommen; die Zustellung ist noch nicht bestätigt.",
      delivered:
        "Dein Plan ist fertig. Die Zustellung per WhatsApp wurde bestätigt.",
      failed:
        "Dein Plan ist fertig. Der WhatsApp-Versand ist fehlgeschlagen. Du kannst ihn erneut anfordern oder den direkten Chat öffnen.",
      uncertain:
        "Dein Plan ist fertig. Die WhatsApp-Zustellung ist aktuell nicht bestätigt. Um doppelte Nachrichten zu vermeiden, wird sie nicht automatisch wiederholt. Öffne bei Bedarf den direkten Chat.",
    };
    message = messages[row.delivery_status] ?? messages.not_requested;
  }
  return {
    id: row.id,
    crawlStatus: row.crawl_status as GrowthStatus["crawlStatus"],
    planStatus: row.plan_status as GrowthStatus["planStatus"],
    deliveryStatus: row.delivery_status as GrowthStatus["deliveryStatus"],
    analysis: jsonValue<WebsiteAnalysis>(row.analysis_json),
    plan,
    message,
    whatsappChatUrl: growthWhatsAppChatUrl(row.id, token, Boolean(plan)),
    expiresAt: new Date(row.expires_at).toISOString(),
  };
}
async function processGrowth(id: string, token: string) {
  if (active >= 4) return;
  active++;
  const owner = randomBytes(16).toString("hex");
  let claimed = false;
  try {
    claimed = await claimGrowthWork(id, owner);
    if (!claimed) return;
    let row = await getGrowthRow(id, token);
    if (!row) return;
    if (["pending", "running"].includes(row.crawl_status)) {
      await patchGrowthRow(id, { crawl_status: "running" }, owner);
      try {
        const analysis = await crawlPracticeWebsite(row.website);
        await patchGrowthRow(
          id,
          {
            analysis_json: JSON.stringify(analysis),
            crawl_status: "ready",
            last_error: null,
          },
          owner
        );
      } catch {
        await patchGrowthRow(
          id,
          {
            crawl_status: "failed",
            last_error: "Websiteanalyse nicht verfügbar",
          },
          owner
        );
      }
    }
    row = await getGrowthRow(id, token);
    if (!row?.lead_id) return;
    if (row.plan_status === "generating") {
      try {
        let analysis = jsonValue<WebsiteAnalysis>(row.analysis_json);
        const answers = enrichAnswersFromWebsite(
          jsonValue<GrowthAnswers>(row.answers_json)!,
          analysis
        );
        await patchGrowthRow(
          id,
          { answers_json: JSON.stringify(answers) },
          owner
        );
        if (analysis && !row.ai_attempted) {
          analysis = await enrichGoogleProfile(analysis, answers);
          await patchGrowthRow(
            id,
            { analysis_json: JSON.stringify(analysis) },
            owner
          );
        }
        let plan = buildGrowthPlan(answers, analysis);
        // Mark attempt before invoking: a process restart must not repeatedly spend AI credits.
        const [result] = await growthPool().execute<any>(
          "UPDATE praxis_wachstumsplans SET ai_attempted=1 WHERE id=? AND ai_attempted=0 AND lease_owner=?",
          [id, owner]
        );
        if (result.affectedRows === 1) plan = await addGrowthExplanation(plan);
        await patchGrowthRow(
          id,
          {
            plan_json: JSON.stringify(plan),
            plan_status: "ready",
            last_error: null,
          },
          owner
        );
      } catch {
        await patchGrowthRow(
          id,
          {
            plan_status: "failed",
            last_error: "Planerstellung fehlgeschlagen",
          },
          owner
        );
        return;
      }
    }
    row = await getGrowthRow(id, token);
    if (!row || row.plan_status !== "ready") return;
    if (row.delivery_status === "pending") {
      // Old instance may have sent before dying. Never blindly replay a possibly sent message.
      await patchGrowthRow(id, { delivery_status: "uncertain" }, owner);
    } else if (
      row.delivery_status === "not_requested" ||
      (row.delivery_status === "not_configured" && deliveryAdapterConfigured())
    ) {
      await patchGrowthRow(id, { delivery_status: "pending" }, owner);
      const result = await deliverGrowthPlan(
        id,
        token,
        jsonValue<GrowthContact>(row.contact_json)!
      );
      await growthPool().execute(
        "UPDATE praxis_wachstumsplans SET delivery_status=?,provider_message_id=COALESCE(provider_message_id,?) WHERE id=? AND lease_owner=? AND delivery_status='pending'",
        [result.status, result.providerMessageId ?? null, id, owner]
      );
    }
    row = await getGrowthRow(id, token);
    if (!row) return;
    if (row.crm_status === "processing")
      await patchGrowthRow(id, { crm_status: "uncertain" }, owner);
    if (row.crm_status === "not_requested") {
      await patchGrowthRow(id, { crm_status: "processing" }, owner);
      const contact = jsonValue<GrowthContact>(row.contact_json)!;
      const answers = jsonValue<GrowthAnswers>(row.answers_json)!;
      const plan = jsonValue<GrowthPlan>(row.plan_json)!;
      const tracking = jsonValue<GrowthTracking>(row.tracking_json) ?? {};
      const parts = contact.name.split(/\s+/);
      const analysis = jsonValue<WebsiteAnalysis>(row.analysis_json);
      const contextNote = `Praxis: ${answers.practiceName}; Region: ${answers.location || "unbekannt"}; Standorte: ${answers.sites ?? "unbekannt"}; Ziel: ${answers.goal}; Engpass: ${plan.bottleneck.title}; Rolle: ${answers.role}; Öffentliche Entscheider laut Website: ${analysis?.decisionMakers.join(", ") || "nicht ermittelt"}; Agenturkosten: ${answers.agencySpend === null ? "unbekannt" : answers.agencySpend + " EUR/Monat"}; Agenturen: ${answers.agencyTypes.join(", ") || "nicht angegeben"}; Planstatus: ready; WhatsAppstatus: ${row.delivery_status}; weiterer Kontakt gewünscht: ${contact.followupConsent ? "ja" : "nein"}.`;
      // CRM sees qualification and consent, not the private access token or full raw answers.
      const requestSignal = AbortSignal.timeout(60000);
      const result = await processLeadAutomation({
        requestSignal,
        firstName: parts[0],
        lastName: parts.slice(1).join(" "),
        email: contact.email,
        phone: contact.phone,
        source: "praxis-wachstumsplan",
        funnel: "praxis-wachstumsplan",
        ...tracking,
        contextNote,
      });
      await patchGrowthRow(
        id,
        {
          crm_status: result.salesSuite.success
            ? "sent"
            : requestSignal.aborted
              ? "uncertain"
              : "failed",
        },
        owner
      );
    }
  } catch {
    console.warn(
      "[Praxis-Wachstumsplan] Verarbeitung unterbrochen; gespeicherter Zustand bleibt erhalten."
    );
  } finally {
    if (claimed) await releaseGrowthWork(id, owner).catch(() => {});
    active--;
  }
}
export function resumeGrowthWork(id: string, token: string) {
  void processGrowth(id, token);
}
