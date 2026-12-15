/**
 * Lead Automation Pipeline
 * Handles: KlickTipp (direct API), SalesSuite CRM (direct API), Make.com Webhook (for Slack + Google Sheets)
 *
 * Architecture:
 * - KlickTipp: Direct HTTP POST to /subscriber/signin
 * - SalesSuite: Direct HTTP calls to create/update contacts + deals + notes
 * - Make.com Webhook: One webhook per funnel, sends ALL lead data. Make handles Slack + Google Sheets.
 */

// ─── Types ───────────────────────────────────────────────────────────────────
export type FunnelType = "ki-report" | "exit-plan" | "traumwebseite" | "selbstzahler" | "praxis-wachstumsplan";

export interface LeadData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  funnel: FunnelType;
  /** Original opt-in source, retained alongside the normalized funnel. */
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  referrer?: string;
  fbclid?: string;
  pageUrl?: string;
  device?: string;
  browser?: string;
  ipAddress?: string;
  userAgent?: string;
  /** Qualification summary only; never an access token or private raw guide. */
  contextNote?: string;
  /** Optional bound for the dedicated growth-plan worker; legacy callers unchanged. */
  requestSignal?: AbortSignal;
}

export interface AutomationResult {
  klicktipp: { success: boolean; error?: string; skipped?: boolean };
  salesSuite: { success: boolean; error?: string; contactId?: string; dealId?: string };
  makeWebhook: { success: boolean; error?: string; skipped?: boolean };
}

async function leadFetch(lead: LeadData, input: string, init?: RequestInit) {
  return fetch(input, { ...init, ...(lead.requestSignal ? { signal: lead.requestSignal } : {}) });
}

// ─── Constants ───────────────────────────────────────────────────────────────
const SALESSUITE_BASE = "https://api.salessuite.com/api";
const KLICKTIPP_BASE = "https://api.klicktipp.com";

// SalesSuite Setter/Closer Pipeline
const PIPELINE_ID = "cmr0xq72s01od8u01h78u0wz1";
const PHASE_ANFRAGE = "cmr0xq73101oe8u01s0bobpab"; // "Anfrage eingegangen"
const PHASE_VERKAUFT = "cmr0xq73101oj8u01a4dzu7qa"; // "Verkauft"

// Funnel → SalesSuite custom field mapping
// No Selbstzahler custom-field ID is known. Generic CRM source/deal/note remain usable.
const FUNNEL_FIELD_MAP: Partial<Record<FunnelType, string>> = {
  "ki-report": "x_leadmagnet_ki_report",
  "exit-plan": "x_leadmagnet_exit_plan",
  "traumwebseite": "x_vsl_traumwebseite_lead",
};

// Funnel display names
const FUNNEL_DISPLAY: Record<FunnelType, string> = {
  "ki-report": "LM_KI-Report",
  "exit-plan": "LM_Exit-Plan",
  "traumwebseite": "VSL_Traumwebseite",
  "selbstzahler": "Selbstzahler",
  "praxis-wachstumsplan": "Praxis-Wachstumsplan",
};

// Automation Make webhooks use env vars; Admin channel webhooks are a separate forwarding path.
const MAKE_WEBHOOK_ENV: Record<FunnelType, string> = {
  "traumwebseite": "MAKE_WEBHOOK_TRAUMWEBSEITE",
  "ki-report": "MAKE_WEBHOOK_KI_REPORT",
  "exit-plan": "MAKE_WEBHOOK_EXIT_PLAN",
  "selbstzahler": "MAKE_WEBHOOK_SELBSTZAHLER",
  "praxis-wachstumsplan": "MAKE_WEBHOOK_WACHSTUMSPLAN",
};

// ─── Phone Validation & Normalization ────────────────────────────────────────
import { parsePhoneNumberFromString, type PhoneNumber } from "libphonenumber-js";

export interface PhoneValidationResult {
  /** The normalized phone number (E.164 format if valid, best-effort if invalid) */
  normalized: string;
  /** Whether the phone number is valid */
  isValid: boolean;
  /** Original input value */
  original: string;
  /** Human-readable issue description (only set if invalid) */
  issue?: string;
}

/**
 * Normalize and validate a phone number using libphonenumber.
 * Always returns a normalized string (best-effort), plus validation info.
 * Default country: DE (Germany)
 */
export function validateAndNormalizePhone(phone: string): PhoneValidationResult {
  const original = phone.trim();
  if (!original) {
    return { normalized: "", isValid: false, original, issue: "Keine Telefonnummer angegeben" };
  }

  // Try parsing with DE as default country
  const parsed: PhoneNumber | undefined = parsePhoneNumberFromString(original, "DE");

  if (parsed && parsed.isValid()) {
    // Valid number → return E.164 format
    return {
      normalized: parsed.format("E.164"),
      isValid: true,
      original,
    };
  }

  // If parsing succeeded but number is not valid (e.g. wrong length)
  if (parsed) {
    return {
      normalized: parsed.format("E.164"), // best-effort E.164
      isValid: false,
      original,
      issue: `Nummer hat ungültige Länge oder ungültigen Nummernblock (erkannt als ${parsed.country || "unbekannt"})`,
    };
  }

  // Parsing completely failed → fallback: manual cleanup
  let cleaned = original.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.slice(2);
  } else if (cleaned.startsWith("0")) {
    cleaned = "+49" + cleaned.slice(1);
  } else if (!cleaned.startsWith("+")) {
    cleaned = "+49" + cleaned;
  }

  return {
    normalized: cleaned,
    isValid: false,
    original,
    issue: `Konnte nicht als gültige Telefonnummer erkannt werden`,
  };
}

/**
 * Legacy wrapper: just returns the normalized string (for backward compat)
 */
export function normalizePhone(phone: string): string {
  return validateAndNormalizePhone(phone).normalized;
}

/**
 * Validate email format
 */
export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── KlickTipp Integration ──────────────────────────────────────────────────
async function processKlickTipp(lead: LeadData): Promise<AutomationResult["klicktipp"]> {
  if (lead.funnel === "selbstzahler" || lead.funnel === "praxis-wachstumsplan") {
    // The generic signin request carries no funnel source. Do not silently subscribe to
    // another offer's follow-up or guess a tag, list, campaign, or download assignment.
    const error = `KlickTipp skipped for ${lead.funnel}: dedicated source/tag mapping is not configured`;
    console.warn(`[LeadAutomation] ${error}`);
    return { success: false, skipped: true, error };
  }
  const apiKey = process.env.KLICKTIPP_API_KEY;
  if (!apiKey) return { success: false, error: "KLICKTIPP_API_KEY not set" };

  try {
    // Build fields object
    const fields: Record<string, string> = {
      fieldFirstName: lead.firstName,
      fieldLastName: lead.lastName,
      fieldMobilePhone: lead.phone,
    };

    const body = {
      apikey: apiKey,
      email: lead.email,
      smsnumber: lead.phone,
      fields,
    };

    const res = await leadFetch(lead, `${KLICKTIPP_BASE}/subscriber/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.status === 200 || res.status === 201) {
      return { success: true };
    }

    const errorData = await res.text();
    console.error("[KlickTipp] Error:", res.status, errorData);
    return { success: false, error: `HTTP ${res.status}: ${errorData}` };
  } catch (err: any) {
    console.error("[KlickTipp] Exception:", err.message);
    return { success: false, error: err.message };
  }
}

// ─── SalesSuite Integration ──────────────────────────────────────────────────
async function processSalesSuite(
  lead: LeadData,
  phoneResult?: PhoneValidationResult
): Promise<{ success: boolean; error?: string; contactId?: string; dealId?: string }> {
  const apiKey = process.env.SALESSUITE_API_KEY;
  if (!apiKey) return { success: false, error: "SALESSUITE_API_KEY not set" };

  const headers = {
    "x-api-key": apiKey,
    "Content-Type": "application/json",
  };

  const now = new Date().toISOString();
  const funnelField = FUNNEL_FIELD_MAP[lead.funnel];
  if (!funnelField) {
    console.warn(`[LeadAutomation] SalesSuite custom field omitted for ${lead.funnel}: no verified field mapping configured; source/deal/note retained.`);
  }

  try {
    // 1. Check if contact exists by email
    const searchRes = await leadFetch(lead,
      `${SALESSUITE_BASE}/v1/contact/by-email?email=${encodeURIComponent(lead.email)}`,
      { headers: { "x-api-key": apiKey } }
    );

    let contactId: string | undefined;
    let isExistingContact = false;

    if (searchRes.ok) {
      const contacts = await searchRes.json();
      if (Array.isArray(contacts) && contacts.length > 0) {
        contactId = contacts[0].contact?.id;
        isExistingContact = true;
      }
    }

    // 2. Create or update contact
    if (!contactId) {
      // Create new contact
      const createBody = {
        contact: {
          utm_source: lead.utmSource || null,
          utm_medium: lead.utmMedium || null,
          utm_campaign: lead.utmCampaign || null,
          utm_content: lead.utmContent || null,
          utm_term: lead.utmTerm || null,
          referer: lead.referrer || null,
          leadSource: `Fast-Track Funnel: ${FUNNEL_DISPLAY[lead.funnel]}`,
          x_lead_erhalten_am: now.split("T")[0], // Date only
          ...(funnelField ? { [funnelField]: now } : {}),
        },
        contactPerson: {
          firstName: lead.firstName,
          lastName: lead.lastName,
          email: lead.email,
          phone: lead.phone,
        },
        skipExistingContactPersonEmailCheck: true,
      };

      const createRes = await leadFetch(lead, `${SALESSUITE_BASE}/v1/contact/create`, {
        method: "POST",
        headers,
        body: JSON.stringify(createBody),
      });

      if (createRes.ok) {
        const created = await createRes.json();
        contactId = created.id || created.contact?.id;
      } else {
        const errText = await createRes.text();
        console.error("[SalesSuite] Create contact error:", createRes.status, errText);
        // If 409 (email exists), try to find again
        if (createRes.status === 409) {
          const retry = await leadFetch(lead,
            `${SALESSUITE_BASE}/v1/contact/by-email?email=${encodeURIComponent(lead.email)}`,
            { headers: { "x-api-key": apiKey } }
          );
          if (retry.ok) {
            const retryData = await retry.json();
            if (Array.isArray(retryData) && retryData.length > 0) {
              contactId = retryData[0].contact?.id;
              isExistingContact = true;
            }
          }
        }
        if (!contactId) {
          return { success: false, error: `Create contact failed: ${createRes.status}` };
        }
      }
    } else {
      // Update existing contact with leadmagnet field + phone + UTM
      const patchBody: Record<string, any> = {
        ...(funnelField ? { [funnelField]: now } : {}),
        phone: lead.phone,
      };
      // Without a dedicated custom field, retain this funnel in the generic source too.
      if (!funnelField) patchBody.leadSource = `Fast-Track Funnel: ${FUNNEL_DISPLAY[lead.funnel]}`;
      // Also update UTM if provided
      if (lead.utmSource) patchBody.utm_source = lead.utmSource;
      if (lead.utmMedium) patchBody.utm_medium = lead.utmMedium;
      if (lead.utmCampaign) patchBody.utm_campaign = lead.utmCampaign;

      await leadFetch(lead, `${SALESSUITE_BASE}/v2/contact/${contactId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(patchBody),
      }).catch(() => {});
    }

    // 3. Check existing deals
    let dealId: string | undefined;
    let hasActiveDealInPipeline = false; // Deal in Setter/Closer that is NOT in "Verkauft"
    let existingDealId: string | undefined;

    const dealsRes = await leadFetch(lead,
      `${SALESSUITE_BASE}/v1/deal/by-email?email=${encodeURIComponent(lead.email)}`,
      { headers: { "x-api-key": apiKey } }
    );

    if (dealsRes.ok) {
      const deals = await dealsRes.json();
      if (Array.isArray(deals)) {
        for (const deal of deals) {
          const d = deal.deal || deal;
          const isInPipeline = d.pipelineId === PIPELINE_ID || d.pipeline?.id === PIPELINE_ID;
          if (isInPipeline) {
            if (d.phaseId !== PHASE_VERKAUFT) {
              // Active deal (not "Verkauft") → don't create a new one
              hasActiveDealInPipeline = true;
              existingDealId = d.id;
            }
            // Deals in "Verkauft" are ignored → new deal will be created
          }
        }
      }
    }

    // 4. Create deal if no ACTIVE deal in pipeline ("Verkauft" doesn't count)
    if (!hasActiveDealInPipeline && contactId) {
      // Create new deal in "Anfrage eingegangen"
      const dealBody = {
        contactId,
        phaseId: PHASE_ANFRAGE,
        name: `${lead.firstName} ${lead.lastName} \u2013 ${FUNNEL_DISPLAY[lead.funnel]}`,
      };

      const dealRes = await leadFetch(lead, `${SALESSUITE_BASE}/v2/deal`, {
        method: "POST",
        headers,
        body: JSON.stringify(dealBody),
      });

      if (dealRes.ok) {
        const dealData = await dealRes.json();
        dealId = dealData.id;
      } else {
        console.error("[SalesSuite] Create deal error:", dealRes.status, await dealRes.text());
      }
    } else if (existingDealId) {
      dealId = existingDealId;
    }

    // 5. Add note (with phone validation warning if applicable)
    const noteParam = dealId ? `dealId=${dealId}` : `contactId=${contactId}`;
    const noteDate = new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" });
    let noteHtml = `<p>Hat sich am <strong>${noteDate}</strong> für den Funnel <strong>${FUNNEL_DISPLAY[lead.funnel]}</strong> von <strong>Bewegungsoptimierer</strong> eingetragen (Funnel: ${lead.funnel}).</p>`;

    if (lead.contextNote) {
      const escaped = lead.contextNote.replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;"}[c] ?? c));
      noteHtml += `<p>${escaped}</p>`;
    }

    // Append phone validation warning if number is invalid
    if (phoneResult && !phoneResult.isValid) {
      noteHtml += `<p>\u26a0\ufe0f <strong>Telefonnummer ung\u00fcltig:</strong> Die eingegebene Nummer \u201e${phoneResult.original}\u201c ${phoneResult.issue || "konnte nicht validiert werden"}. Bitte manuell pr\u00fcfen.</p>`;
    }

    await leadFetch(lead, `${SALESSUITE_BASE}/v1/note?${noteParam}`, {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "text/html" },
      body: noteHtml,
    }).catch((err) => console.error("[SalesSuite] Note error:", err.message));

    return { success: true, contactId, dealId };
  } catch (err: any) {
    console.error("[SalesSuite] Exception:", err.message);
    return { success: false, error: err.message };
  }
}

// ─── Make.com Webhook ────────────────────────────────────────────────────────
/**
 * Sends ALL lead data to the Make.com webhook for this funnel.
 * Make handles: Slack notification to #pf-neue-leads + Google Sheets append.
 */
async function processMakeWebhook(lead: LeadData): Promise<AutomationResult["makeWebhook"]> {
  const webhookUrl = process.env[MAKE_WEBHOOK_ENV[lead.funnel]];
  if (!webhookUrl) {
    const error = `No Make webhook URL configured for funnel: ${lead.funnel}`;
    console.warn(`[LeadAutomation] ${error}; Sheets/Slack automation skipped.`);
    return { success: false, skipped: true, error };
  }

  try {
    const payload = {
      // Lead data
      firstName: lead.firstName,
      lastName: lead.lastName,
      fullName: `${lead.firstName} ${lead.lastName}`.trim(),
      email: lead.email,
      phone: lead.phone,
      funnel: lead.funnel,
      source: lead.source ?? lead.funnel,
      funnelDisplay: FUNNEL_DISPLAY[lead.funnel],
      // UTM data
      utmSource: lead.utmSource || "",
      utmMedium: lead.utmMedium || "",
      utmCampaign: lead.utmCampaign || "",
      utmContent: lead.utmContent || "",
      utmTerm: lead.utmTerm || "",
      referrer: lead.referrer || "",
      // Tracking data
      fbclid: lead.fbclid || "",
      pageUrl: lead.pageUrl || "",
      device: lead.device || "",
      browser: lead.browser || "",
      userAgent: lead.userAgent || "",
      ipAddress: lead.ipAddress || "",
      // Metadata
      timestamp: new Date().toISOString(),
      timestampDE: new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" }),
    };

    const res = await leadFetch(lead, webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok || res.status === 200 || res.status === 202) {
      return { success: true };
    }

    const errorText = await res.text();
    console.error("[MakeWebhook] Error:", res.status, errorText);
    return { success: false, error: `HTTP ${res.status}: ${errorText}` };
  } catch (err: any) {
    console.error("[MakeWebhook] Exception:", err.message);
    return { success: false, error: err.message };
  }
}

// ─── Main Pipeline ───────────────────────────────────────────────────────────
/**
 * Process a new opt-in lead through all integrations.
 * Runs all integrations in parallel for speed, collects results.
 */
export async function processLeadAutomation(lead: LeadData): Promise<AutomationResult> {
  // Validate and normalize phone
  const phoneResult = validateAndNormalizePhone(lead.phone);
  lead.phone = phoneResult.normalized;
  lead.email = lead.email.trim().toLowerCase();

  // Run all integrations in parallel (pass phone validation to SalesSuite for note)
  const [klicktipp, salesSuite, makeWebhook] = await Promise.allSettled([
    processKlickTipp(lead),
    processSalesSuite(lead, phoneResult),
    processMakeWebhook(lead),
  ]);

  return {
    klicktipp: klicktipp.status === "fulfilled" ? klicktipp.value : { success: false, error: "Promise rejected" },
    salesSuite: salesSuite.status === "fulfilled" ? salesSuite.value : { success: false, error: "Promise rejected" },
    makeWebhook: makeWebhook.status === "fulfilled" ? makeWebhook.value : { success: false, error: "Promise rejected" },
  };
}
