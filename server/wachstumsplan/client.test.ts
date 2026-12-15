import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  consumePrivateGrowthLink,
  readGrowthSession,
  saveGrowthSession,
  validateGrowthContact,
  growthDeliveryCopy,
  safeWhatsAppUrl,
  captureGrowthTracking,
} from "../../client/src/lib/wachstumsplan";
let data: Map<string, string>;
let replace: ReturnType<typeof vi.fn>;
beforeEach(() => {
  data = new Map();
  replace = vi.fn();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => data.get(k) || null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
  vi.stubGlobal("window", {
    location: {
      pathname: "/praxis-wachstumsplan/ergebnis",
      hash: "",
      search: "",
      origin: "https://go.physiofreiheit.de",
    },
    history: { state: null, replaceState: replace },
  });
  vi.stubGlobal("document", { referrer: "" });
  saveGrowthSession(null);
});
afterEach(() => vi.unstubAllGlobals());
describe("Growth client privacy and contract", () => {
  it("consumes private fragment synchronously, stores only in this tab, clears address", () => {
    window.location.hash = "#id=" + "a".repeat(32) + "&token=" + "b".repeat(64);
    const s = consumePrivateGrowthLink();
    expect(s?.id).toBe("a".repeat(32));
    expect(readGrowthSession()).toEqual(s);
    expect(replace).toHaveBeenCalledWith(
      null,
      "",
      "/praxis-wachstumsplan/ergebnis"
    );
  });
  it("does not accept query credentials", () => {
    window.location.search =
      "?id=" + "a".repeat(32) + "&token=" + "b".repeat(64);
    expect(consumePrivateGrowthLink()).toBeNull();
    expect(replace).toHaveBeenCalled();
  });
  it("requires both a real number and transactional permission", () => {
    const c = {
      name: "Max Muster",
      email: "max@example.test",
      phone: "",
      whatsappConsent: false,
      followupConsent: false,
    };
    expect(validateGrowthContact(c).contact).toBeNull();
    expect(
      validateGrowthContact({ ...c, phone: "01791234567" }).contact
    ).toBeNull();
    expect(
      validateGrowthContact({
        ...c,
        phone: "01791234567",
        whatsappConsent: true,
      }).contact?.phone
    ).toBe("+491791234567");
  });
  it("never equates provider acceptance or a chat with delivery", () => {
    expect(growthDeliveryCopy("accepted").text).toContain(
      "noch nicht bestätigt"
    );
    expect(growthDeliveryCopy("not_configured").title).toContain(
      "Kein automatischer"
    );
    expect(safeWhatsAppUrl("https://wa.me/491791653801")).toBeTruthy();
    expect(safeWhatsAppUrl("https://wa.me.evil.example/")).toBeNull();
  });
  it("captures campaign fields without contacts or credentials", () => {
    window.location.search =
      "?utm_source=meta&phone=01791234567&email=max%40example.test&token=secret&answer=secret";
    window.location.hash = "#id=secret";
    expect(captureGrowthTracking()).toEqual({ utmSource: "meta" });
  });
});

describe("Unavailable session storage", () => {
  it("retains recoverable private fragment rather than erasing its only credentials", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    window.location.hash = "#id=" + "a".repeat(32) + "&token=" + "b".repeat(64);
    expect(consumePrivateGrowthLink()?.id).toBe("a".repeat(32));
    expect(replace).toHaveBeenCalledWith(
      null,
      "",
      "/praxis-wachstumsplan/ergebnis" + window.location.hash
    );
  });
});
