import { afterEach, describe, expect, it, vi } from "vitest";
import {
  callbackAuthorized,
  deliverGrowthPlan,
  privatePlanUrl,
} from "./delivery";
const contact = {
  name: "Test",
  email: "test@example.test",
  phone: "+491791234567",
  whatsappConsent: true as const,
  followupConsent: false,
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("Praxis-Wachstumsplan WhatsApp state boundary", () => {
  it("missing dedicated configuration never falls back to another report", async () => {
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_WEBHOOK", "");
    vi.stubEnv("MAKE_WEBHOOK_KI_REPORT", "https://example.test/other");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect((await deliverGrowthPlan("id", "token", contact)).status).toBe(
      "not_configured"
    );
    expect(f).not.toHaveBeenCalled();
  });
  it("generic Make Accepted is not delivery or provider acceptance", async () => {
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_WEBHOOK", "https://example.test/growth");
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", "isolated-secret");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Accepted", { status: 202 }))
    );
    expect((await deliverGrowthPlan("id", "token", contact)).status).toBe(
      "uncertain"
    );
  });
  it("provider message ID confirms acceptance only, not delivered", async () => {
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_WEBHOOK", "https://example.test/growth");
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", "isolated-secret");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              providerMessageId: "wamid.test",
              status: "delivered",
            }),
            { status: 200 }
          )
      )
    );
    expect(await deliverGrowthPlan("id", "token", contact)).toEqual({
      status: "accepted",
      providerMessageId: "wamid.test",
    });
  });
  it("network timeout is uncertain and is not replayed as definite failure", async () => {
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_WEBHOOK", "https://example.test/growth");
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", "isolated-secret");
    const f = vi.fn(async () => {
      throw new Error("timeout");
    });
    vi.stubGlobal("fetch", f);
    expect((await deliverGrowthPlan("id", "token", contact)).status).toBe(
      "uncertain"
    );
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("private key stays in fragment and callbacks require exact secret", () => {
    const url = new URL(privatePlanUrl("id", "secret-token"));
    expect(url.search).toBe("");
    expect(url.hash).toContain("secret-token");
    vi.stubEnv("WACHSTUMSPLAN_WHATSAPP_SECRET", "isolated-secret");
    expect(callbackAuthorized("Bearer isolated-secret")).toBe(true);
    expect(callbackAuthorized("Bearer invalid")).toBe(false);
  });
});
