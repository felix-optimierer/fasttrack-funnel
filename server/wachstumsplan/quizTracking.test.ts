import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { TrpcContext } from "../_core/context";

const state = vi.hoisted(() => ({
  refs: [] as Array<{ current: any }>, cursor: 0,
  effects: [] as Array<() => void>, mutate: vi.fn(), navigate: vi.fn(),
}));
vi.mock("react", () => ({
  useRef: (initial: any) => {
    const index = state.cursor++;
    state.refs[index] ??= { current: initial };
    return state.refs[index];
  },
  useEffect: (effect: () => void) => state.effects.push(effect),
}));
vi.mock("wouter", () => ({ useLocation: () => ["", state.navigate] }));
vi.mock("@/lib/trpc", () => ({ trpc: { tracking: { pageView: { useMutation: () => ({ mutate: state.mutate }) } } } }));
vi.mock("../funnel-db", async importOriginal => ({
  ...await importOriginal<typeof import("../funnel-db")>(), insertPageView: vi.fn(),
}));
vi.mock("../db", () => ({ getDb: vi.fn() }));
vi.mock("../admin-auth", () => ({
  ADMIN_COOKIE: "mock-admin", isAdminRequest: vi.fn(), createAdminToken: vi.fn(), validateAdminCredentials: vi.fn(),
}));

import {
  GROWTH_QUIZ_QUESTION_IDS, GROWTH_QUIZ_PAGES, GROWTH_QUIZ_VISITOR_PATTERN,
  growthQuizPage, growthQuizPath, growthQuizStoragePage, isGrowthQuizPage,
  isGrowthQuizQuestionId, isGrowthQuizTrackingHost,
} from "../../shared/growthQuizTracking";
import { useGrowthQuizPageView } from "../../client/src/hooks/useGrowthQuizPageView";
import { appRouter } from "../routers";
import { insertPageView } from "../funnel-db";
import { getDb } from "../db";
import { isAdminRequest } from "../admin-auth";

const visitorId = `gq_${"a".repeat(32)}`;
const caller = (hostname = "go.physiofreiheit.de") => appRouter.createCaller({
  user: null, req: { hostname, headers: { "user-agent": "NEVER SAVE", "x-forwarded-for": "203.0.113.10" }, socket: { remoteAddress: "203.0.113.11" } }, res: {},
} as unknown as TrpcContext);
const renderHook = (id: unknown) => {
  state.cursor = 0;
  state.effects = [];
  useGrowthQuizPageView(id);
  state.effects.forEach(effect => effect());
};
function mockWindow(hostname = "go.physiofreiheit.de", storageBlocked = false) {
  const storage = new Map<string, string>();
  const win = {
    location: { pathname: "/praxis-wachstumsplan/start", search: "?email=PRIVATE", hash: "#token=PRIVATE", hostname },
    sessionStorage: {
      getItem: vi.fn((key: string) => { if (storageBlocked) throw new Error("blocked"); return storage.get(key) ?? null; }),
      setItem: vi.fn((key: string, value: string) => storage.set(key, value)),
    },
    crypto: { getRandomValues: (bytes: Uint8Array) => { bytes.fill(10); return bytes; } },
  };
  state.navigate.mockImplementation((path: string) => {
    win.location.pathname = path; win.location.search = ""; win.location.hash = "";
  });
  vi.stubGlobal("window", win);
  return win;
}

beforeEach(() => {
  vi.clearAllMocks(); state.refs = []; state.cursor = 0; state.effects = [];
  vi.mocked(isAdminRequest).mockResolvedValue(true);
  vi.mocked(getDb).mockRejectedValue(new Error("No unmocked database access allowed"));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("No external requests allowed")));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("fixed public growth quiz identifiers", () => {
  it("contains exactly the current questions, with no consent or removed constraint questions", () => {
    expect(GROWTH_QUIZ_QUESTION_IDS).toHaveLength(37);
    expect(new Set(GROWTH_QUIZ_QUESTION_IDS).size).toBe(37);
    for (const removed of ["constraints", "contact-whatsappConsent", "contact-followupConsent"]) {
      expect(isGrowthQuizQuestionId(removed)).toBe(false);
    }
  });
  it.each(GROWTH_QUIZ_QUESTION_IDS)("maps only safe ID %s into the path and fixed DB alias", id => {
    expect(growthQuizPath(id)).toBe(`/praxis-wachstumsplan/start/${id}`);
    expect(isGrowthQuizPage(growthQuizPage(id))).toBe(true);
    expect(growthQuizStoragePage(id).length).toBeLessThanOrEqual(32);
  });
  it.each(["", "answer", "person@example.test", "teamSize?email=x", "teamSize#token=x", "teamSize/private", "TeamSize", "%74eamSize", null, { answer: "teamSize" }])("rejects dynamic/unsafe IDs %j", value => {
    expect(isGrowthQuizQuestionId(value)).toBe(false);
    expect(growthQuizPath(value)).toBeNull();
    expect(growthQuizPage(value)).toBeNull();
  });
  it("rejects full URLs, queries, fragments, database aliases and arbitrary path suffixes", () => {
    for (const value of ["https://go.physiofreiheit.de/praxis-wachstumsplan/start/teamSize", "/praxis-wachstumsplan/start/teamSize", "praxis-wachstumsplan/start/teamSize?token=x", "praxis-wachstumsplan/start/teamSize#private", "gq/teamSize", "praxis-wachstumsplan/start/unknown"]) {
      expect(isGrowthQuizPage(value)).toBe(false);
    }
    expect(GROWTH_QUIZ_PAGES).toHaveLength(37);
    expect(isGrowthQuizTrackingHost("go.physiofreiheit.de")).toBe(true);
    for (const host of ["localhost", "preview.manus.computer", "go.physiofreiheit.de.evil.test", "go.physiofreiheit.de:3000"]) expect(isGrowthQuizTrackingHost(host)).toBe(false);
  });
});

describe("isolated first-party hook (no DOM required)", () => {
  it("replaces URLs, strips query/fragment and counts back navigation without counting same-question rerenders", () => {
    const win = mockWindow();
    renderHook("teamSize"); renderHook("website"); renderHook("teamSize"); renderHook("teamSize");
    expect(state.navigate).toHaveBeenCalledWith("/praxis-wachstumsplan/start/teamSize", { replace: true });
    expect(win.location.search).toBe(""); expect(win.location.hash).toBe("");
    expect(win.location.pathname).toBe("/praxis-wachstumsplan/start/teamSize");
    expect(state.mutate).toHaveBeenCalledTimes(3);
    expect(state.mutate.mock.calls.map(([input]) => input.page)).toEqual([growthQuizPage("teamSize"), growthQuizPage("website"), growthQuizPage("teamSize")]);
    const ids = state.mutate.mock.calls.map(([input]) => input.visitorId);
    expect(new Set(ids).size).toBe(1); expect(GROWTH_QUIZ_VISITOR_PATTERN.test(ids[0])).toBe(true);
    for (const [input] of state.mutate.mock.calls) expect(Object.keys(input).sort()).toEqual(["page", "visitorId"]);
    expect(win.sessionStorage.getItem).toHaveBeenCalledWith("ft_growth_quiz_tab_id");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("counts every repeated forward/back revisit with the same anonymous tab ID and newest last-seen question", () => {
    const win = mockWindow();
    const visits = ["teamSize", "website", "practiceName", "website", "teamSize", "website", "teamSize"];
    for (const id of visits) {
      renderHook(id);
      renderHook(id);
      renderHook(id);
    }
    expect(state.mutate).toHaveBeenCalledTimes(visits.length);
    expect(state.mutate.mock.calls.map(([input]) => input.page)).toEqual(visits.map(growthQuizPage));
    const id = state.mutate.mock.calls[0][0].visitorId;
    for (const [input] of state.mutate.mock.calls) expect(input).toEqual({ page: expect.any(String), visitorId: id });
    expect(state.mutate).toHaveBeenLastCalledWith({ page: growthQuizPage("teamSize"), visitorId: id });
    expect(win.sessionStorage.setItem).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("suppresses repeated same-question effects even when the URL needs sanitizing again", () => {
    const win = mockWindow();
    renderHook("website");
    win.location.search = "?email=PRIVATE";
    win.location.hash = "#token=PRIVATE";
    renderHook("website"); renderHook("website");
    expect(state.mutate).toHaveBeenCalledOnce();
    expect(win.location.pathname).toBe("/praxis-wachstumsplan/start/website");
    expect(win.location.search).toBe(""); expect(win.location.hash).toBe("");
    expect(state.mutate.mock.calls[0][0]).toEqual({ page: growthQuizPage("website"), visitorId: expect.stringMatching(GROWTH_QUIZ_VISITOR_PATTERN) });
  });
  it("keeps SPA quiz identity when moving from the base to a question route", () => {
    const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
    expect(app.indexOf('path="/praxis-wachstumsplan/start/:question"')).toBeLessThan(app.indexOf('path="/praxis-wachstumsplan/start"'));
    expect(app.match(/key="growth-quiz"[^\n]+component=\{PraxisWachstumsplanStart\}/g)).toHaveLength(2);
  });
  it("does not send in preview, but still updates the slug", () => {
    mockWindow("preview.manus.computer"); renderHook("teamSize");
    expect(state.navigate).toHaveBeenCalled(); expect(state.mutate).not.toHaveBeenCalled();
  });
  it("fails closed without sessionStorage, without using access tokens or persistent IDs", () => {
    mockWindow("go.physiofreiheit.de", true); renderHook("teamSize");
    expect(state.mutate).not.toHaveBeenCalled();
  });
  it("does nothing for untrusted IDs", () => {
    mockWindow(); renderHook("contact-followupConsent"); renderHook("email@example.test");
    expect(state.navigate).not.toHaveBeenCalled(); expect(state.mutate).not.toHaveBeenCalled();
  });
});

describe("tracking router privacy boundary (mock writes only)", () => {
  it.each(GROWTH_QUIZ_QUESTION_IDS)("stores question %s without IP, UA, UTM or referrer", async id => {
    await expect(caller().tracking.pageView({ page: growthQuizPage(id)!, visitorId })).resolves.toEqual({ success: true });
    expect(insertPageView).toHaveBeenCalledWith({ page: growthQuizStoragePage(id), visitorId,
      ipAddress: null, userAgent: null, utmSource: null, utmMedium: null, utmCampaign: null,
      utmTerm: null, utmContent: null, referrer: null });
    expect(getDb).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
  it.each(["utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent", "referrer", "answers", "email", "contact", "token", "pageUrl", "eventData", "ipAddress", "userAgent"])("rejects extra quiz input %s", async key => {
    await expect(caller().tracking.pageView({ page: growthQuizPage("teamSize")!, visitorId, [key]: "PRIVATE" } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(insertPageView).not.toHaveBeenCalled();
  });
  it.each([undefined, "", "persistent-visitor", "token", "person@example.test"])("requires a separately generated anonymous tab ID, not %s", async id => {
    await expect(caller().tracking.pageView({ page: growthQuizPage("teamSize")!, visitorId: id } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(insertPageView).not.toHaveBeenCalled();
  });
  it.each(["praxis-wachstumsplan/start/unknown", "praxis-wachstumsplan/start/contact-followupConsent", "praxis-wachstumsplan/start/teamSize?private=yes", "praxis-wachstumsplan/start/teamSize#token=secret"])("rejects unlisted page %s", async page => {
    await expect(caller().tracking.pageView({ page, visitorId } as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(insertPageView).not.toHaveBeenCalled();
  });
  it("does not persist preview traffic even if the hook is bypassed", async () => {
    await caller("preview.manus.computer").tracking.pageView({ page: growthQuizPage("website")!, visitorId });
    expect(insertPageView).not.toHaveBeenCalled();
  });
  it("preserves existing funnel tracking and attribution", async () => {
    await caller().tracking.pageView({ page: "selbstzahler", visitorId: "old-id", utmSource: "meta", referrer: "https://example.test" });
    expect(insertPageView).toHaveBeenCalledWith(expect.objectContaining({ page: "selbstzahler", visitorId: "old-id", utmSource: "meta", referrer: "https://example.test", ipAddress: "203.0.113.10", userAgent: "NEVER SAVE" }));
  });
});

describe("admin-only bounded question count query", () => {
  const range = { startDate: "2026-12-01", endDate: "2026-12-16" };
  it("requires existing admin authentication before reading the DB", async () => {
    vi.mocked(isAdminRequest).mockResolvedValue(false);
    await expect(caller().admin.getGrowthQuizFunnelCounts(range)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(getDb).not.toHaveBeenCalled();
  });
  it.each([
    { startDate: "2026-02-30", endDate: "2026-03-01" },
    { startDate: "2026-12-16", endDate: "2026-12-01" },
    { startDate: "2026-01-01", endDate: "2026-12-16" },
  ])("rejects invalid, reversed or unbounded range %j", async dates => {
    await expect(caller().admin.getGrowthQuizFunnelCounts(dates)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(getDb).not.toHaveBeenCalled();
  });
  it("returns all question counts in stable order and only aggregate data", async () => {
    const queryRows = [
      [{ page: "gq/teamSize", views: 8, visitors: 5 }, { page: "gq/website", views: 4, visitors: 3 }],
      [], [{ page: "gq/teamSize", visitors: 2 }, { page: "gq/website", visitors: 3 }],
    ];
    const select = vi.fn(() => {
      const rows = queryRows.shift();
      const builder: any = {};
      for (const method of ["from", "where", "groupBy", "innerJoin", "as"]) builder[method] = vi.fn(() => builder);
      builder.then = (resolve: (rows: any) => void) => Promise.resolve(rows).then(resolve);
      return builder;
    });
    vi.mocked(getDb).mockResolvedValue({ select } as any);
    const result = await caller().admin.getGrowthQuizFunnelCounts(range);
    expect(result.questions).toHaveLength(37);
    expect(result.questions[0]).toEqual({ questionId: "teamSize", page: growthQuizPage("teamSize"), views: 8, visitors: 5, lastQuestionVisitors: 2 });
    expect(result.questions[1]).toMatchObject({ questionId: "website", visitors: 3, lastQuestionVisitors: 3 });
    expect(result.questions[2]).toMatchObject({ views: 0, visitors: 0, lastQuestionVisitors: 0 });
    expect(JSON.stringify(result)).not.toContain(visitorId);
    expect(insertPageView).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
});
