import mysql, {
  type RowDataPacket,
  type ResultSetHeader,
} from "mysql2/promise";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type {
  GrowthAnswers,
  GrowthContact,
  GrowthPlan,
  GrowthTracking,
  WebsiteAnalysis,
} from "../../shared/wachstumsplan";

export interface GrowthRow extends RowDataPacket {
  id: string;
  token_hash: string;
  website: string;
  crawl_status: string;
  plan_status: string;
  delivery_status: string;
  analysis_json: string | null;
  answers_json: string | null;
  contact_json: string | null;
  tracking_json: string | null;
  plan_json: string | null;
  lead_id: number | null;
  ai_attempted: number;
  crm_status: string;
  provider_message_id: string | null;
  lease_owner: string | null;
  lease_until: Date | null;
  last_error: string | null;
  expires_at: Date;
  created_at: Date;
}
let pool: mysql.Pool | null = null;
export function growthPool() {
  if (!process.env.DATABASE_URL) throw new Error("Datenbank nicht verfügbar");
  if (!pool) {
    const uri = process.env.DATABASE_URL.replace(/[?&]ssl=.*$/, "");
    const host = new URL(uri).hostname;
    pool = mysql.createPool({
      uri,
      ssl: ["127.0.0.1", "localhost", "::1"].includes(host)
        ? undefined
        : { rejectUnauthorized: true },
      connectionLimit: 4,
      maxIdle: 2,
      idleTimeout: 240000,
      connectTimeout: 10000,
      waitForConnections: true,
    });
  }
  return pool;
}
export async function closeGrowthPool() {
  await pool?.end();
  pool = null;
}
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function tokenMatches(token: string, hash: string) {
  if (!/^[a-f0-9]{64}$/.test(token) || !/^[a-f0-9]{64}$/.test(hash))
    return false;
  return timingSafeEqual(
    Buffer.from(hashToken(token), "hex"),
    Buffer.from(hash, "hex")
  );
}
export function jsonValue<T>(value: string | null): T | null {
  return value ? (JSON.parse(value) as T) : null;
}
export async function createGrowthSession(website: string) {
  const id = randomBytes(16).toString("hex");
  const accessToken = randomBytes(32).toString("hex");
  await growthPool().execute(
    "INSERT INTO praxis_wachstumsplans (id,token_hash,website,expires_at) VALUES (?,?,?,DATE_ADD(NOW(),INTERVAL 1 DAY))",
    [id, hashToken(accessToken), website]
  );
  return { id, accessToken };
}
export async function getGrowthRow(id: string, token: string) {
  const [rows] = await growthPool().execute<GrowthRow[]>(
    "SELECT * FROM praxis_wachstumsplans WHERE id=? AND expires_at>NOW()",
    [id]
  );
  return rows[0] && tokenMatches(token, rows[0].token_hash) ? rows[0] : null;
}
export async function claimGrowthWork(id: string, owner: string) {
  const [r] = await growthPool().execute<ResultSetHeader>(
    "UPDATE praxis_wachstumsplans SET lease_owner=?,lease_until=DATE_ADD(NOW(),INTERVAL 3 MINUTE) WHERE id=? AND expires_at>NOW() AND (lease_until IS NULL OR lease_until<NOW())",
    [owner, id]
  );
  return r.affectedRows === 1;
}
const allowedFields = new Set([
  "crawl_status",
  "plan_status",
  "delivery_status",
  "analysis_json",
  "plan_json",
  "last_error",
  "provider_message_id",
  "crm_status",
]);
export async function patchGrowthRow(
  id: string,
  values: Record<string, string | null>,
  leaseOwner?: string
) {
  const entries = Object.entries(values);
  if (!entries.length || entries.some(([key]) => !allowedFields.has(key)))
    throw new Error("Ungültige Aktualisierung");
  const suffix = leaseOwner ? " AND lease_owner=?" : "";
  await growthPool().execute(
    `UPDATE praxis_wachstumsplans SET ${entries.map(([key]) => `${key}=?`).join(",")} WHERE id=?${suffix}`,
    [
      ...entries.map(([, value]) => value),
      id,
      ...(leaseOwner ? [leaseOwner] : []),
    ]
  );
}
export async function releaseGrowthWork(id: string, owner: string) {
  await growthPool().execute(
    "UPDATE praxis_wachstumsplans SET lease_owner=NULL,lease_until=NULL WHERE id=? AND lease_owner=?",
    [id, owner]
  );
}
export async function saveGrowthSubmission(
  id: string,
  token: string,
  answers: GrowthAnswers,
  contact: GrowthContact,
  tracking: GrowthTracking
) {
  const c = await growthPool().getConnection();
  try {
    await c.beginTransaction();
    const [rows] = await c.execute<GrowthRow[]>(
      "SELECT * FROM praxis_wachstumsplans WHERE id=? AND expires_at>NOW() FOR UPDATE",
      [id]
    );
    const row = rows[0];
    if (!row || !tokenMatches(token, row.token_hash))
      throw new Error("NOT_FOUND");
    if (row.lead_id !== null) {
      const existing = jsonValue<GrowthContact>(row.contact_json);
      if (existing?.email !== contact.email)
        throw new Error("ALREADY_SUBMITTED");
      await c.commit();
      return row.lead_id;
    }
    if (answers.website !== row.website) throw new Error("WEBSITE_CHANGED");
    const [duplicates] = await c.execute<RowDataPacket[]>(
      "SELECT id FROM leads WHERE email=? AND source='praxis-wachstumsplan' AND createdAt>=DATE_SUB(NOW(),INTERVAL 2 MINUTE) LIMIT 1",
      [contact.email]
    );
    const [lead] = await c.execute<ResultSetHeader>(
      "INSERT INTO leads (name,email,phone,source,webhookStatus,crmStatus,isDuplicate,utmSource,utmMedium,utmCampaign,utmTerm,utmContent,referrer,fbclid,pageUrl) VALUES (?,?,?,'praxis-wachstumsplan','none','new',?,?,?,?,?,?,?,?,'https://go.physiofreiheit.de/praxis-wachstumsplan/start')",
      [
        contact.name,
        contact.email,
        contact.phone,
        duplicates.length > 0 ? 1 : 0,
        tracking.utmSource ?? null,
        tracking.utmMedium ?? null,
        tracking.utmCampaign ?? null,
        tracking.utmTerm ?? null,
        tracking.utmContent ?? null,
        tracking.referrer ?? null,
        tracking.fbclid ?? null,
      ]
    );
    if (!lead.insertId) throw new Error("Lead konnte nicht gespeichert werden");
    const consentRecord = {
      ...contact,
      consentVersion: "wachstumsplan-2026-12-16",
      consentAt: new Date().toISOString(),
    };
    await c.execute(
      "UPDATE praxis_wachstumsplans SET answers_json=?,contact_json=?,tracking_json=?,lead_id=?,plan_status='generating',delivery_status='not_requested',expires_at=DATE_ADD(NOW(),INTERVAL 30 DAY) WHERE id=?",
      [
        JSON.stringify(answers),
        JSON.stringify(consentRecord),
        JSON.stringify(tracking),
        lead.insertId,
        id,
      ]
    );
    await c.commit();
    return lead.insertId;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
export async function purgeExpiredGrowthRows() {
  // This table contains only this resource. No existing funnel leads are removed.
  await growthPool().execute(
    "DELETE FROM praxis_wachstumsplans WHERE expires_at<NOW() LIMIT 100"
  );
}
export async function growthAdminSummary(leadId: number) {
  const [rows] = await growthPool().execute<GrowthRow[]>(
    "SELECT * FROM praxis_wachstumsplans WHERE lead_id=? AND expires_at>NOW() ORDER BY created_at DESC LIMIT 1",
    [leadId]
  );
  const row = rows[0];
  if (!row) return null;
  const answers = jsonValue<GrowthAnswers>(row.answers_json);
  const plan = jsonValue<GrowthPlan>(row.plan_json);
  const contact = jsonValue<GrowthContact>(row.contact_json);
  return {
    id: row.id,
    practiceName: answers?.practiceName,
    goal: answers?.goal,
    role: answers?.role,
    coDecisionMakers: answers?.coDecisionMakers,
    agencySpend: answers?.agencySpend,
    agencyTypes: answers?.agencyTypes,
    planStatus: row.plan_status,
    deliveryStatus: row.delivery_status,
    crmStatus: row.crm_status,
    bottleneck: plan?.bottleneck,
    plan,
    analysis: jsonValue<WebsiteAnalysis>(row.analysis_json),
    followupConsent: contact?.followupConsent,
  };
}
