import { timingSafeEqual } from "node:crypto";
import type { GrowthContact, GrowthStatus } from "../../shared/wachstumsplan";
export type DeliveryResult = {
  status: GrowthStatus["deliveryStatus"];
  providerMessageId?: string;
};
export function privatePlanUrl(id: string, token: string) {
  return `https://go.physiofreiheit.de/praxis-wachstumsplan/ergebnis#id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`;
}
export function growthWhatsAppChatUrl(
  id: string,
  token: string,
  ready: boolean
) {
  const text = ready
    ? `Hallo PhysioFreiheit, hier ist mein Praxis-Wachstumsplan: ${privatePlanUrl(id, token)}. Ich möchte ihn gerne mit euch besprechen.`
    : "Hallo PhysioFreiheit, ich erstelle gerade meinen Praxis-Wachstumsplan und habe eine Frage dazu.";
  return `https://wa.me/491791653801?text=${encodeURIComponent(text)}`;
}
export function deliveryAdapterConfigured() {
  return Boolean(
    process.env.WACHSTUMSPLAN_WHATSAPP_WEBHOOK &&
      process.env.WACHSTUMSPLAN_WHATSAPP_SECRET
  );
}
export function callbackAuthorized(value: string | undefined) {
  const secret = process.env.WACHSTUMSPLAN_WHATSAPP_SECRET;
  if (!secret || !value?.startsWith("Bearer ")) return false;
  const actual = Buffer.from(value.slice(7));
  const expected = Buffer.from(secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export async function deliverGrowthPlan(
  id: string,
  token: string,
  contact: GrowthContact
): Promise<DeliveryResult> {
  if (!deliveryAdapterConfigured()) return { status: "not_configured" };
  const url = new URL(process.env.WACHSTUMSPLAN_WHATSAPP_WEBHOOK!);
  // Operator-provided adapter, never visitor-controlled and never another report's webhook.
  if (url.protocol !== "https:" || url.username || url.password)
    return { status: "failed" };
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.WACHSTUMSPLAN_WHATSAPP_SECRET}`,
        "Idempotency-Key": `praxis-wachstumsplan-${id}`,
      },
      body: JSON.stringify({
        event: "praxis_wachstumsplan_ready",
        id,
        idempotencyKey: `praxis-wachstumsplan-${id}`,
        name: contact.name,
        phone: contact.phone,
        planUrl: privatePlanUrl(id, token),
        deliveryConsent: true,
        consentVersion: "wachstumsplan-2026-12-16",
        callbackUrl:
          "https://go.physiofreiheit.de/api/wachstumsplan/delivery-status",
      }),
    });
    if (!response.ok)
      return {
        status:
          response.status >= 500 || response.status === 408
            ? "uncertain"
            : "failed",
      };
    // A plain 200/202 or Make's 'Accepted' is not proof that WhatsApp accepted a message.
    const text = await response.text();
    if (text.length > 10000) return { status: "uncertain" };
    let data: { providerMessageId?: string; status?: string };
    try {
      data = JSON.parse(text);
    } catch {
      return { status: "uncertain" };
    }
    if (
      !data.providerMessageId ||
      data.providerMessageId.length > 255 ||
      !["accepted", "delivered"].includes(data.status ?? "")
    )
      return { status: "uncertain" };
    // Only authenticated callbacks confirm delivery; even adapter response 'delivered' starts accepted.
    return { status: "accepted", providerMessageId: data.providerMessageId };
  } catch {
    return { status: "uncertain" };
  }
}
