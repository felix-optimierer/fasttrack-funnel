import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import type {
  GrowthPlan,
  GrowthSession,
  GrowthStatus,
} from "../../shared/wachstumsplan";

const state = vi.hoisted(() => ({
  session: null as GrowthSession | null,
  status: null as GrowthStatus | null,
  error: "",
  refreshing: false,
  refresh: vi.fn(),
  privateMeta: vi.fn(),
  request: vi.fn(),
  seo: vi.fn(),
}));

vi.mock("@/lib/wachstumsplan", async importOriginal => ({
  ...(await importOriginal<
    typeof import("../../client/src/lib/wachstumsplan")
  >()),
  consumePrivateGrowthLink: () => state.session,
  useGrowthStatus: () => ({
    status: state.status,
    error: state.error,
    refreshing: state.refreshing,
    refresh: state.refresh,
  }),
  usePrivateGrowthMeta: state.privateMeta,
  growthRequest: state.request,
}));
vi.mock("@/components/SEO", () => ({
  SEO: (props: unknown) => {
    state.seo(props);
    return null;
  },
}));
vi.mock("wouter", async () => {
  const { createElement } = await import("react");
  return {
    Link: ({ children, ...props }: { children: import("react").ReactNode }) =>
      createElement("a", props, children),
  };
});

import DankePraxisWachstumsplan, {
  GrowthThankyouVideo,
} from "../../client/src/pages/DankePraxisWachstumsplan";

const session: GrowthSession = {
  id: "private-growth-session",
  accessToken: "private-token-never-send-to-booking",
};
const plan: GrowthPlan = {
  knowledgeVersion: "test",
  goal: "Planbar wachsen",
  bottleneck: {
    id: "capacity",
    title: "Dein individueller Engpass",
    reason: "Die freie Kapazität deiner Praxis zuerst prüfen.",
  },
  economics: {
    text: "Szenario",
    contributionPerSale: null,
    requiredSales: null,
  },
  levers: [],
  weeks: [],
  defer: [],
  offer: "",
  nextStep: "",
  decisionInvite: "Gemeinsam den passenden Startpunkt prüfen.",
};
function status(overrides: Partial<GrowthStatus> = {}): GrowthStatus {
  return {
    id: session.id,
    crawlStatus: "ready",
    planStatus: "generating",
    deliveryStatus: "pending",
    analysis: null,
    plan: null,
    message: "",
    whatsappChatUrl: "https://wa.me/49123456789",
    expiresAt: "2099-01-01T00:00:00Z",
    ...overrides,
  };
}
const render = () =>
  renderToStaticMarkup(createElement(DankePraxisWachstumsplan));
const text = (html: string) =>
  html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VITE_GROWTH_THANKYOU_WISTIA_ID", undefined);
  vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: vi.fn() });
  state.session = session;
  state.status = status();
  state.error = "";
  state.refreshing = false;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("private Wachstumsplan thank-you page", () => {
  it("renders only the real generating state with an indeterminate accessible bar", () => {
    const html = render();
    expect(text(html)).toContain(
      "Dein individueller Maßnahmenplan wird gerade erstellt."
    );
    expect(text(html)).toContain("individuelle Praxis-Situation");
    expect(text(html)).toContain("Das dauert einen Moment.");
    expect(html).toContain('role="progressbar"');
    expect(html).not.toMatch(/aria-valuenow|aria-valuemax|\d+\s*%/);
    expect(text(html)).not.toContain("Dein Plan ist bereit.");
    expect(html).not.toContain("/praxis-wachstumsplan/ergebnis");
    expect(text(html)).not.toContain("WhatsApp-Zustellung bestätigt");
  });

  it("shows no video box, placeholder, player or third-party booking embed without an original", () => {
    const html = render();
    expect(html).not.toMatch(
      /growth-thankyou-video-title|<iframe|<wistia-player|fast\.wistia|calendly\.com|<script/
    );
    expect(text(html)).not.toContain("Persönliche Nachricht abspielen");
    expect(html).toContain('href="/termin?quelle=praxis-wachstumsplan"');
    expect(text(html)).toContain("Jetzt kostenlose Praxisanalyse buchen");
    expect(text(html)).not.toContain("Jetzt Termin buchen");
  });

  it("makes booking voluntary, without gating the plan or consenting to further calls", () => {
    const html = render();
    expect(text(html)).toContain("Die Buchung ist freiwillig.");
    expect(text(html)).toContain("Deinen Plan erhältst du auch ohne Termin.");
    expect(text(html)).toContain(
      "Deine Abgabe ist keine Einwilligung zu weiteren Anrufen."
    );
    expect(text(html)).toContain("kurzen Telefonat");
    expect(html).not.toMatch(/<input|followupConsent/);
    expect(state.request).not.toHaveBeenCalled();
    const booking = html.match(/<a[^>]+href="\/termin[^>]*>/)?.[0];
    expect(booking).toContain('referrerPolicy="no-referrer"');
    expect(booking).not.toContain(session.id);
    expect(booking).not.toContain(session.accessToken);
  });

  it("prioritizes the available private plan and removes the creation bar when ready", () => {
    state.status = status({ planStatus: "ready", plan });
    const html = render();
    expect(text(html)).toContain("Dein Plan ist bereit.");
    expect(text(html)).toContain(plan.bottleneck.title);
    expect(text(html)).toContain(plan.bottleneck.reason);
    expect(html).toContain('href="/praxis-wachstumsplan/ergebnis"');
    expect(html).not.toContain('role="progressbar"');
    expect(text(html)).not.toContain("wird gerade erstellt");
    expect(
      html.indexOf("Meinen privaten Praxis-Wachstumsplan ansehen")
    ).toBeLessThan(html.indexOf("Jetzt kostenlose Praxisanalyse buchen"));
    const planLink = html.match(
      /<a[^>]+href="\/praxis-wachstumsplan\/ergebnis"[^>]*>/
    )?.[0];
    expect(planLink).toContain("bg-gradient-to-b");
    expect(text(html)).toContain(plan.decisionInvite);
    expect(text(html)).not.toContain("WhatsApp-Zustellung bestätigt");
  });

  it("does not forge completion or creation activity after a failed plan", () => {
    state.status = status({ planStatus: "failed", plan });
    const html = render();
    expect(text(html)).toContain(
      "Dein Plan konnte noch nicht erstellt werden."
    );
    expect(text(html)).toContain("Deine bestätigte Abgabe bleibt gespeichert.");
    expect(text(html)).toContain("Fehlgeschlagenen Schritt erneut anfragen");
    expect(html).not.toContain('role="progressbar"');
    expect(text(html)).not.toContain("Dein Plan ist bereit.");
    expect(text(html)).not.toContain("wird gerade erstellt");
    expect(html).not.toContain('href="/praxis-wachstumsplan/ergebnis"');
  });

  it("does not claim a ready plan when the status lacks the actual plan", () => {
    state.status = status({ planStatus: "ready", plan: null });
    const html = render();
    expect(text(html)).not.toContain("Dein Plan ist bereit.");
    expect(text(html)).not.toContain("wird gerade erstellt");
    expect(html).not.toContain('role="progressbar"');
    expect(html).not.toContain('href="/praxis-wachstumsplan/ergebnis"');
    expect(text(html)).toContain("hier verfügbar ist");
  });

  it("does not equate unknown status or draft with confirmed submission", () => {
    for (const current of [null, status({ planStatus: "draft" })]) {
      state.status = current;
      const html = render();
      expect(html).not.toContain('role="progressbar"');
      expect(text(html)).not.toContain("Deine Angaben sind gespeichert.");
      expect(text(html)).not.toContain("Dein Plan ist bereit.");
      expect(text(html)).not.toContain("Jetzt kostenlose Praxisanalyse buchen");
    }
  });

  it("keeps missing private access private, even if a video ID is configured", () => {
    state.session = null;
    vi.stubEnv("VITE_GROWTH_THANKYOU_WISTIA_ID", "a1b2c3d4e5");
    const html = render();
    expect(text(html)).toContain("Dein Plan ist privat.");
    expect(html).not.toContain("growth-thankyou-video-title");
    expect(html).not.toContain("Jetzt kostenlose Praxisanalyse buchen");
    expect(html).not.toContain('role="progressbar"');
    expect(state.privateMeta).toHaveBeenCalledOnce();
  });

  it("preserves independently confirmed WhatsApp delivery and the self-open chat", () => {
    state.status = status({
      planStatus: "ready",
      plan,
      deliveryStatus: "delivered",
    });
    const html = render();
    expect(text(html)).toContain("WhatsApp-Zustellung bestätigt");
    expect(html).toContain('href="https://wa.me/49123456789"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(text(html)).toContain("Eine Nachricht sendest du selbst.");
    expect(state.request).not.toHaveBeenCalled();
  });

  it("keeps uncertain delivery non-retriable and rejects forged chat URLs", () => {
    state.status = status({
      planStatus: "failed",
      deliveryStatus: "uncertain",
      whatsappChatUrl: "https://wa.me.evil.test/49123456789",
    });
    const html = render();
    expect(text(html)).toContain("Zustellung noch nicht eindeutig bestätigt");
    expect(text(html)).not.toContain(
      "Fehlgeschlagenen Schritt erneut anfragen"
    );
    expect(text(html)).not.toContain("WhatsApp-Chat selbst öffnen");
    expect(html).not.toContain("evil.test");
  });

  it("preserves status-read error and retry rendering without mutating the request", () => {
    state.error = "Verbindung noch nicht bestätigt.";
    state.refreshing = true;
    const html = render();
    expect(text(html)).toContain(state.error);
    expect(text(html)).toContain("Wird geprüft …");
    expect(html).toContain("disabled");
    expect(state.request).not.toHaveBeenCalled();
  });

  it("keeps the existing private metadata, no-store request and fragment navigation helpers", () => {
    const page = readFileSync(
      new URL(
        "../../client/src/pages/DankePraxisWachstumsplan.tsx",
        import.meta.url
      ),
      "utf8"
    );
    const client = readFileSync(
      new URL("../../client/src/lib/wachstumsplan.ts", import.meta.url),
      "utf8"
    );
    expect(page).toContain("useState(consumePrivateGrowthLink)");
    expect(page).toContain("usePrivateGrowthMeta()");
    expect(page).toContain("growthNavigationUrl(GROWTH_RESULT_URL, session)");
    expect(page).toContain("encodeURIComponent(session.id)");
    expect(client).toContain('cache: "no-store"');
    expect(client).toContain('referrerPolicy: "no-referrer"');
    expect(client).toContain("noindex, nofollow, noarchive");
  });
});

describe("dedicated original thank-you video configuration", () => {
  it.each([
    undefined,
    "",
    "short",
    "a1b2c3d4e55",
    "A1B2C3D4E5",
    "a1b2c3d4e-",
    "https://fast.wistia.net/embed/iframe/a1b2c3d4e5",
  ])("renders nothing for missing or invalid ID %s", id => {
    vi.stubEnv("VITE_GROWTH_THANKYOU_WISTIA_ID", id);
    expect(renderToStaticMarkup(createElement(GrowthThankyouVideo))).toBe("");
  });

  it("offers a small two-click player only for a valid configured original, with no external load before play", () => {
    vi.stubEnv("VITE_GROWTH_THANKYOU_WISTIA_ID", "a1b2c3d4e5");
    const html = render();
    expect(html).toContain('id="growth-thankyou-video-title"');
    expect(html).toContain("max-w-lg");
    expect(text(html)).toContain(
      "Persönliche Nachricht abspielen (lädt Wistia)"
    );
    expect(text(html)).toContain("Erst mit Klick auf Abspielen");
    expect(html).not.toMatch(
      /<iframe|<script|https:\/\/fast\.wistia|6f29tx1vos|gbgtl8rg7j/
    );
    expect(state.request).not.toHaveBeenCalled();
  });
});
