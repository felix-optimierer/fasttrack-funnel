import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { GROWTH_QUIZ_QUESTION_IDS, growthQuizPage, growthQuizPath } from "../../shared/growthQuizTracking";

const mock = vi.hoisted(() => ({ useQuery: vi.fn() }));
vi.mock("@/lib/trpc", () => ({
  trpc: { admin: { getGrowthQuizFunnelCounts: { useQuery: mock.useQuery } } },
}));

import { GrowthQuizFunnelStats } from "../../client/src/components/GrowthQuizFunnelStats";

const range = { startDate: "2026-12-01", endDate: "2026-12-16", label: "Benutzerdefiniert" };
const dayMs = 24 * 60 * 60 * 1000;
const endAfter = (start: string, days: number) => new Date(Date.parse(`${start}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10);
const questions = () => GROWTH_QUIZ_QUESTION_IDS.map((questionId, index) => ({
  questionId, page: growthQuizPage(questionId), views: index === 0 ? 1234 : 0,
  visitors: index === 0 ? 12 : 0, lastQuestionVisitors: index === 0 ? 5 : 0,
}));
const success = (rows = questions()) => ({
  data: { startDate: range.startDate, endDate: range.endDate, timeZone: "UTC", questions: rows },
  isLoading: false, isError: false,
});
const render = (dateRange = range) => renderToStaticMarkup(createElement(GrowthQuizFunnelStats, { dateRange }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.useQuery.mockReturnValue(success());
  // The UI receives mocked query results only; any accidental network call must fail.
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("No external requests allowed")));
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe("small growth quiz panel in the existing admin funnel", () => {
  it("renders all 37 public question slugs and only the three aggregate counts", () => {
    const html = render();
    expect(html).toContain("Frage / Slug");
    expect(html).toContain("Ansichten");
    expect(html).toContain("Eindeutige Tabs");
    expect(html).toContain("Zuletzt gesehen (Tabs)");
    expect(html.match(/scope="col"/g)).toHaveLength(4);
    expect(html.match(/scope="row"/g)).toHaveLength(37);
    for (const id of GROWTH_QUIZ_QUESTION_IDS) expect(html).toContain(growthQuizPath(id));
    expect(html).toMatch(/>1\.234<\/td>/);
    expect(html).toMatch(/>12<\/td>/);
    expect(html).toMatch(/>5<\/td>/);
    expect(html).toMatch(/>0<\/td>/);
    expect(html).toContain("UTC, beide Tage eingeschlossen");
    expect(html).toContain("keine eindeutigen Personen");
    expect(html).toContain("letzte beobachtete Frage");
    expect(html).toContain("Abbruch-Indiz, kein gesicherter Abbruch");
    expect(html).toContain("Bedingte Fragen und Zurücknavigation");
    expect(html).not.toMatch(/Abbruchrate|Abbrüche|Conversion-Rate|%/);
  });

  it("forwards the existing date range without labels and updates when it changes", () => {
    render();
    expect(mock.useQuery).toHaveBeenLastCalledWith(
      { startDate: range.startDate, endDate: range.endDate }, { enabled: true, retry: false },
    );
    const changed = { startDate: "2026-12-16", endDate: "2026-12-16", label: "Heute" };
    render(changed);
    expect(mock.useQuery).toHaveBeenLastCalledWith(
      { startDate: changed.startDate, endDate: changed.endDate }, { enabled: true, retry: false },
    );
  });

  it.each(["2026-01-01", "2026-03-01", "2026-10-01", "2028-02-01"])(
    "allows exactly 90 inclusive UTC days, including DST/leap-year windows, from %s", startDate => {
      render({ startDate, endDate: endAfter(startDate, 89), label: "90 Tage" });
      expect(mock.useQuery.mock.lastCall?.[1].enabled).toBe(true);
    },
  );

  it("disables 91 inclusive days and does not show even cached data or zero claims", () => {
    const html = render({ startDate: "2026-01-01", endDate: endAfter("2026-01-01", 90), label: "91 Tage" });
    expect(mock.useQuery.mock.lastCall?.[1].enabled).toBe(false);
    expect(html).toContain("höchstens 90 Tage einschließlich Start- und Enddatum");
    expect(html).toContain("keine Frageauswertung abgefragt");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("keine Frageaufrufe erfasst");
  });

  it.each([
    ["2026-02-30", "2026-03-01"], ["2026-12-16", "2026-12-01"],
    ["", "2026-12-16"], ["2026-1-01", "2026-01-02"],
  ])("disables invalid or reversed UTC ranges %s to %s", (startDate, endDate) => {
    const html = render({ startDate, endDate, label: "Ungültig" });
    expect(mock.useQuery.mock.lastCall?.[1].enabled).toBe(false);
    expect(html).toContain("gültigen Zeitraum");
    expect(html).not.toContain("<table");
  });

  it("shows loading separately from empty data", () => {
    mock.useQuery.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    const html = render();
    expect(html).toContain("Frageauswertung wird geladen");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("keine Frageaufrufe erfasst");
  });

  it("reports query errors honestly and hides cached numbers and raw error details", () => {
    mock.useQuery.mockReturnValue({ ...success(), isError: true, error: new Error("PRIVATE_TOKEN_AND_CONTACT") });
    const html = render();
    expect(html).toContain('role="alert"');
    expect(html).toContain("konnte nicht geladen werden");
    expect(html).toContain("keine Zahlen angezeigt");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("PRIVATE_TOKEN_AND_CONTACT");
    expect(html).not.toContain("keine Frageaufrufe erfasst");
  });

  it("shows unavailable data rather than treating it as zero", () => {
    mock.useQuery.mockReturnValue({ data: undefined, isLoading: false, isError: false });
    const html = render();
    expect(html).toContain("derzeit nicht verfügbar");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("keine Frageaufrufe erfasst");
  });

  it("retains all fixed question rows when successful results really are zero", () => {
    mock.useQuery.mockReturnValue(success(questions().map(row => ({ ...row, views: 0, visitors: 0, lastQuestionVisitors: 0 }))));
    const html = render();
    expect(html).toContain("keine Frageaufrufe erfasst");
    expect(html.match(/scope="row"/g)).toHaveLength(37);
    expect(html.match(/>0<\/td>/g)).toHaveLength(37 * 3);
  });

  it("handles an empty response without claiming zero visits", () => {
    mock.useQuery.mockReturnValue(success([]));
    const html = render();
    expect(html).toContain("Keine Fragedaten");
    expect(html).not.toContain("keine Frageaufrufe erfasst");
  });

  it("never renders extra IDs, leads, contacts, tokens or untrusted response pages", () => {
    mock.useQuery.mockReturnValue(success([
      ...questions().map(row => ({ ...row,
        page: "PRIVATE_PAGE?email=PRIVATE_EMAIL#token=PRIVATE_TOKEN",
        visitorId: "gq_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", leadId: "PRIVATE_LEAD",
        contact: { name: "PRIVATE_NAME", email: "PRIVATE_EMAIL", phone: "PRIVATE_PHONE" },
        accessToken: "PRIVATE_TOKEN",
      })),
      { questionId: "PRIVATE_QUESTION?token=PRIVATE_TOKEN", page: "PRIVATE_PAGE", views: 999, visitors: 999, lastQuestionVisitors: 999 },
    ] as any));
    const html = render();
    expect(html).not.toContain("PRIVATE_");
    expect(html).not.toContain("gq_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    expect(html).not.toMatch(/visitorId|leadId|accessToken|>999<\/td>/);
    expect(html.match(/scope="row"/g)).toHaveLength(37);
    expect(html).toContain(growthQuizPath("teamSize"));
  });

  it("integrates once at the bottom of FunnelTab, retaining existing funnel sections and auth", () => {
    const admin = readFileSync(new URL("../../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    const funnel = admin.slice(admin.indexOf("function FunnelTab("), admin.indexOf("function SubmissionsTab("));
    expect(admin.match(/<GrowthQuizFunnelStats dateRange=\{dateRange\} \/>/g)).toHaveLength(1);
    expect(funnel).toContain("Full-Funnel Übersicht");
    expect(funnel).toContain("<ChannelFunnelCard");
    expect(funnel).toContain("UTM-Analyse");
    expect(funnel.indexOf("<GrowthQuizFunnelStats")).toBeGreaterThan(funnel.indexOf("UTM-Analyse"));
    expect(admin).toContain('tab === "funnel" && <FunnelTab dateRange={dateRange}');
    expect(admin).toContain("if (!meQuery.data?.isAdmin)");
  });
});
