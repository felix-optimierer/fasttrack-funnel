import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  EMPTY_GROWTH_ANSWERS,
  TEAM_SIZE_OPTIONS,
  growthAnswersSchema,
  type GrowthAnswers,
} from "../../shared/wachstumsplan";
import {
  QUIZ_VIEWS,
  QUIZ_GROUP_KEYS,
  getQuizViews,
  restoreQuizView,
  moveQuizView,
  isLastQuizView,
  quizViewForField,
  validateQuizView,
  prepareQuizAnswers,
  failedAttemptsQuizTitle,
  isQuizSingleSelectionView,
} from "../../client/src/lib/wachstumsplanQuiz";
import {
  SimpleSelectionCards,
  QuizSocialProof,
} from "../../client/src/components/WachstumsplanQuizShell";
import {
  advanceQuizSelection,
  createQuizNavigationGate,
  updateQuizMultipleSelection,
} from "../../client/src/lib/wachstumsplanQuizNavigation";
import { readGrowthDraft } from "../../client/src/lib/wachstumsplan";
import PraxisWachstumsplanStart from "../../client/src/pages/PraxisWachstumsplanStart";

vi.mock("../../client/src/hooks/useGrowthQuizPageView", () => ({
  useGrowthQuizPageView: vi.fn(),
}));
vi.mock("wouter", () => ({
  useLocation: () => ["/praxis-wachstumsplan/start", vi.fn()],
}));
vi.mock("../../client/src/lib/wachstumsplan", async importOriginal => ({
  ...(await importOriginal<
    typeof import("../../client/src/lib/wachstumsplan")
  >()),
  readGrowthDraft: vi.fn(),
  readGrowthSession: () => ({
    id: "safe-mocked-session",
    accessToken: "mock-access-token-123",
  }),
  captureGrowthTracking: () => ({}),
  useGrowthStatus: () => ({ status: null, error: "", refresh: vi.fn() }),
  usePrivateGrowthMeta: vi.fn(),
}));

const contact = {
  name: "Max Muster",
  email: "max@example.test",
  phone: "01791234567",
  whatsappConsent: true,
  followupConsent: false,
};
const answers: GrowthAnswers = {
  ...EMPTY_GROWTH_ANSWERS,
  teamSize: TEAM_SIZE_OPTIONS[2],
  practiceName: "Testpraxis",
  recurringTask: "Dienstplanung und Abrechnung",
  failedAttempts: "Bisher noch nichts versucht",
  targetGoal: "In 6 Monaten planbar neue Patienten gewinnen.",
  location: "Nürnberg",
  website: "https://example.test/",
  openFte: 1,
  offers: ["Selbstzahlerleistungen vor Ort"],
  activities: ["Keine dieser Maßnahmen"],
  agencyTypes: ["Keine"],
  constraints: ["Keine besondere Grenze"],
};
beforeEach(() => vi.stubGlobal("sessionStorage", { getItem: () => null }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function validate(
  id: string,
  overrides: Partial<GrowthAnswers> = {},
  c = contact
) {
  const a = { ...answers, ...overrides };
  const views = getQuizViews(a);
  return validateQuizView(a, c, views, views.find(item => item.id === id)!);
}

describe("Quiz display pagination preserves the contractual questionnaire", () => {
  it("covers all current input fields, excluding removed and backend-only fields", () => {
    expect(new Set(QUIZ_VIEWS.map(item => item.id)).size).toBe(
      QUIZ_VIEWS.length
    );
    for (const [group, keys] of QUIZ_GROUP_KEYS.entries()) {
      const displayed = new Set(
        QUIZ_VIEWS.filter(item => item.group === group).flatMap(
          item => item.keys
        )
      );
      expect([...displayed].sort()).toEqual([...keys].sort());
    }
    expect(new Set(QUIZ_VIEWS.flatMap(item => item.keys))).toEqual(
      new Set(
        Object.keys(EMPTY_GROWTH_ANSWERS).filter(
          key =>
            ![
              "location",
              "sites",
              "coDecisionMakers",
              "onboardingOwner",
              "responseTime",
              "developmentTime",
              "recruitingPeriod",
              "financialPeriod",
              "offerName",
              "price",
              "additionalCosts",
              "sales",
              "capacity",
              "valueBasis",
              "recommendationProcess",
              "recommendations",
              "delegatedOwner",
              "targetTreatmentHours",
              "targetExtraProfit",
              "targetNewFte",
              "targetPeriod",
              "constraints",
            ].includes(key)
        )
      )
    );
  });
  it("puts the required website immediately after the exact first team question", () => {
    expect(QUIZ_VIEWS[0].title).toBe(
      "Wie viele Mitarbeiter sind in deiner Praxis beschäftigt?"
    );
    expect(QUIZ_VIEWS[1].keys).toEqual(["website"]);
    expect(QUIZ_VIEWS[1].group).toBe(1);
  });
  it("uses exactly one question per view, never option subpages", () => {
    for (const item of QUIZ_VIEWS) {
      expect(item.keys.length).toBe(item.contactKey ? 0 : 1);
      expect(item.title).not.toContain("Weitere Auswahl");
    }
  });
  it("only skips the pre-existing recruiting and offer-dependent groups", () => {
    const noOffer = getQuizViews({
      ...answers,
      openFte: null,
      offers: ["Noch nichts"],
    });
    expect(noOffer.some(item => [4, 10, 11].includes(item.group))).toBe(false);
    expect(noOffer.map(item => item.id)).toEqual(
      QUIZ_VIEWS.filter(item => ![4, 10, 11].includes(item.group)).map(
        item => item.id
      )
    );
    expect(getQuizViews(answers).map(view => view.id)).toEqual(
      QUIZ_VIEWS.map(view => view.id)
    );
    expect(
      getQuizViews({ ...answers, openFte: 0 }).some(item => item.group === 4)
    ).toBe(false);
  });
  it("has separate name, email, phone, transactional and voluntary permission pages; only the last submits", () => {
    expect(
      QUIZ_VIEWS.filter(item => item.group === 15).map(item => item.contactKey)
    ).toEqual(["name", "email", "phone"]);
    const views = getQuizViews(answers);
    expect(
      views.filter(item => isLastQuizView(views, item)).map(item => item.id)
    ).toEqual(["contact-phone"]);
  });
  it("retains same-group display location on reload and supports legacy group-only drafts", () => {
    expect(restoreQuizView(QUIZ_VIEWS, 14, "targetExtraProfit").id).toBe(
      "targetGoal"
    );
    expect(restoreQuizView(QUIZ_VIEWS, 14).id).toBe("targetGoal");
    expect(
      restoreQuizView(getQuizViews({ ...answers, openFte: 0 }), 4, "rooms")
        .group
    ).toBe(5);
    expect(restoreQuizView(QUIZ_VIEWS, 0, "invalid").id).toBe("teamSize");
  });
  it("moves forward/back across views and skipped groups without mutating answers", () => {
    const before = JSON.stringify(answers);
    const views = getQuizViews({ ...answers, openFte: 0 });
    const demand = views.find(item => item.id === "demand")!;
    const next = moveQuizView(views, demand, 1);
    expect(next.id).toBe("activities");
    expect(moveQuizView(views, next, -1)).toBe(demand);
    expect(moveQuizView(views, views[0], -1)).toBe(views[0]);
    expect(moveQuizView(views, views.at(-1)!, 1)).toBe(views.at(-1));
    expect(JSON.stringify(answers)).toBe(before);
  });
  it("keeps unknown numbers distinct from zero and preserves skip normalization without mutating state", () => {
    const a = {
      ...answers,
      openFte: null,
      offers: ["Noch nichts"] as GrowthAnswers["offers"],
      sales: 0,
      applications: 2,
    };
    const prepared = prepareQuizAnswers(a);
    expect(prepared.sales).toBeNull();
    expect(prepared.applications).toBeNull();
    expect(a.sales).toBe(0);
    expect(a.applications).toBe(2);
    expect(prepareQuizAnswers(answers).revenue).toBeNull();
    expect(prepareQuizAnswers({ ...answers, sales: 0 }).sales).toBeNull();
    expect(growthAnswersSchema.safeParse(prepared).success).toBe(true);
  });
});

describe("Quiz intermediate and original full-group validation", () => {
  it("validates website before practice name and excludes removed region from the group gate", () => {
    expect(validate("website", { practiceName: "", location: "" })).toEqual({});
    expect(validate("website", { website: "" })).toHaveProperty("website");
    expect(validate("practiceName", { practiceName: "" })).toHaveProperty(
      "practiceName"
    );
    expect(
      validate("practiceName", {
        location: "",
        sites: null,
        coDecisionMakers: "",
      })
    ).toEqual({});
  });
  it("does not block role because goal is still unanswered", () => {
    expect(validate("role", { goal: undefined })).toEqual({});
    expect(validate("goal", { role: undefined })).toHaveProperty("role");
  });
  it.each(["activities", "agencyTypes", "offers"] as const)(
    "shows every %s option on one view and requires a selection",
    key => {
      const ids = QUIZ_VIEWS.filter(item => item.keys.includes(key)).map(
        item => item.id
      );
      expect(ids).toEqual([key]);
      expect(validate(ids.at(-1)!, { [key]: [] })).toHaveProperty(key);
    }
  );
  it("retains group-level required selections even at a later optional field", () => {
    expect(validate("strengths", { activities: [] })).toHaveProperty(
      "activities"
    );
    expect(validate("extraContext", { constraints: [] })).toEqual({});
  });
  it("keeps working-hours contradictions and paid-agency contradictions", () => {
    expect(
      validate("ownerTreatmentHours", {
        ownerTreatmentHours: 50,
        ownerWorkHours: 40,
      })
    ).toHaveProperty("ownerTreatmentHours");
    expect(
      validate("strategicHours", {
        ownerTreatmentHours: 50,
        ownerWorkHours: 40,
      })
    ).toHaveProperty("ownerTreatmentHours");
    expect(
      validate("agencyTypes", { agencySpend: 200, agencyTypes: ["Keine"] })
    ).toHaveProperty("agencyTypes");
  });
  it("keeps optional unknowns permitted and rejects invalid numeric values on their view", () => {
    expect(validate("revenue", { revenue: null })).toEqual({});
    expect(validate("revenue", { revenue: 0 })).toEqual({});
    expect(validate("revenue", { revenue: -1 })).toHaveProperty("revenue");
    expect(validate("strategicHours", { strategicHours: -1 })).toHaveProperty(
      "strategicHours"
    );
    expect(validate("strategicHours", { strategicHours: 169 })).toHaveProperty(
      "strategicHours"
    );
    expect(
      validate("strategicHours", { strategicHours: Infinity })
    ).toHaveProperty("strategicHours");
    expect(validate("strategicHours", { strategicHours: NaN })).toHaveProperty(
      "strategicHours"
    );
    expect(validate("strategicHours", { strategicHours: 0 })).toEqual({});
    expect(validate("strategicHours", { strategicHours: 2.5 })).toEqual({});
    expect(validate("strategicHours", { strategicHours: null })).toEqual({});
  });
  it("validates only current contact field before the final full contract gate", () => {
    expect(
      validate(
        "contact-name",
        {},
        { ...contact, email: "", phone: "", whatsappConsent: false }
      )
    ).toEqual({});
    expect(
      validate("contact-name", {}, { ...contact, name: "" })
    ).toHaveProperty("name");
    expect(
      validate("contact-email", {}, { ...contact, email: "invalid" })
    ).toHaveProperty("email");
    expect(
      validate("contact-phone", {}, { ...contact, phone: "123" })
    ).toHaveProperty("phone");
    expect(
      validate("contact-phone", {}, { ...contact, whatsappConsent: false })
    ).toHaveProperty("phone");
  });
  it("routes validation errors back to the exact input or first option page", () => {
    expect(quizViewForField(QUIZ_VIEWS, "phone").id).toBe("contact-phone");
    expect(quizViewForField(QUIZ_VIEWS, "effort").id).toBe("effort");
    expect(quizViewForField(QUIZ_VIEWS, "practiceName").id).toBe(
      "practiceName"
    );
  });
});

describe("Rendered quiz pages with safe tab-only drafts and no API", () => {
  it.each(QUIZ_VIEWS.map(item => [item.id, item] as const))(
    "renders %s compactly with only its fields and original customer proof",
    (id, view) => {
      vi.stubGlobal("sessionStorage", {
        getItem: (key: string) =>
          key === "physiofreiheit:growth:quiz-view:v1" ? id : null,
      });
      vi.mocked(readGrowthDraft).mockReturnValue({
        answers,
        contact,
        step: view.group,
        sessionWebsite: answers.website,
      });
      const html = renderToStaticMarkup(
        createElement(PraxisWachstumsplanStart)
      );
      expect(html).toContain(`data-growth-quiz="${id}"`);
      expect(html.includes("data-growth-quiz-next")).toBe(
        !isQuizSingleSelectionView(view)
      );
      expect(html).toContain(
        `data-growth-quiz-auto-advance="${isQuizSingleSelectionView(view)}"`
      );
      expect(html).toContain("data-growth-quiz-proof");
      const variant = QUIZ_VIEWS.findIndex(item => item.id === id) % 5;
      const expert = ["numbersQuality", "ownSystem", "contact-name"].includes(
        id
      );
      if (!expert)
        expect(html).toContain(
          [
            "Über 80 5-Sterne-Bewertungen",
            "Über 270 betreute Praxisinhaber",
            "Dreifach TÜV-zertifiziert",
            "Über 8.340 Menschen bei Live-Events von Felix &amp; Robin",
            "32 Video-Fallstudien von Praxisinhabern",
          ][variant]
        );
      expect(html.includes("data-growth-quiz-proof-stars")).toBe(
        !expert && variant === 0
      );
      expect(html).not.toMatch(
        /<details|<summary|<select|Mehr zur Angabe|Hinweise zu dieser Frage|Websiteprüfung|id="growth-[^"]+-hint|<script/
      );
      expect(html).toMatch(
        /<header[^>]*data-growth-quiz-header[^>]*class="[^"]*w-full[^"]*justify-center/
      );
      expect(html).toContain("data-growth-quiz-logo");
      expect((html.match(/<iframe/g) || []).length).toBe(expert ? 1 : 0);
      if (expert) {
        expect(html).toContain(
          "https://widget.trustmarkt.de/embed/v1/render/aBXAObVRjrMnR1WYGny4/P4pa5dXEvxnO2AgmeW3b"
        );
        expect(html).toContain('referrerPolicy="origin"');
        expect(html).not.toContain("data-growth-quiz-proof-stars");
      }
      expect(html.match(/<header[\s\S]*?<\/header>/)?.[0]).not.toContain(
        "max-w-"
      );
      const labels = [...html.matchAll(/<label([^>]*)>([\s\S]*?)<\/label>/g)];
      const fieldLabels = labels.filter(match => /for="growth-/.test(match[1]));
      for (const label of fieldLabels)
        expect(label[1].includes("sr-only")).toBe(view.keys.length <= 1);
      expect(html).not.toMatch(/<div[^>]*class="[^"]*grid[^"]*">\s*<\/div>/);
      expect(html).not.toMatch(/progressbar|aria-valuenow|Schritt \d|6–9/);
      const inputKeys = [...html.matchAll(/id="growth-([^"]+)"/g)]
        .map(match => match[1])
        .filter(key => !key.endsWith("-hint") && !key.endsWith("-error"));
      const expected = [
        ...view.keys,
        ...(["name", "email", "phone"].includes(view.contactKey || "")
          ? [`contact-${view.contactKey}`]
          : []),
      ].sort();
      expect(inputKeys.sort()).toEqual(expected);
      for (let index = 1; index <= 7; index++)
        expect(html).toContain(`/images/wachstumsplan-kunden-${index}.webp`);
      const expectedCheckboxes: Record<string, number> = {
        activities: 7,
        agencyTypes: 10,
        offers: 5,
        "contact-phone": 1,
      };
      expect((html.match(/type="checkbox"/g) || []).length).toBe(
        expectedCheckboxes[id] || 0
      );
      if (view.contactKey === "name" || view.contactKey === "followupConsent") {
        expect(html).toContain("Wir verwenden deine Angaben");
        expect(html).toContain("Datenschutzerklärung");
        expect(html).toContain('href="/datenschutz"');
      }
      if (view.contactKey === "whatsappConsent") {
        expect(html).toContain("ausschließlich für diesen Planversand");
        expect(html).toContain("data-growth-quiz-next");
      }
      if (view.contactKey === "followupConsent") {
        expect(html).not.toContain("checked=");
        expect(html).toContain("Nicht erforderlich für meinen Plan");
      }
      if (id === "teamSize")
        for (const option of TEAM_SIZE_OPTIONS)
          expect(html).toContain(`value="${option}"`);
    }
  );
  it("does not precheck either consent on a fresh contact draft", () => {
    for (const contactKey of ["whatsappConsent", "followupConsent"]) {
      vi.stubGlobal("sessionStorage", {
        getItem: () => `contact-${contactKey}`,
      });
      vi.mocked(readGrowthDraft).mockReturnValue({
        answers,
        contact: { ...contact, whatsappConsent: false, followupConsent: false },
        step: 15,
      });
      expect(
        renderToStaticMarkup(createElement(PraxisWachstumsplanStart))
      ).not.toContain("checked=");
    }
  });
});

describe("Quiz repeated-click navigation protection", () => {
  it("rejects synchronous and short-delay duplicate advances until the displayed view settles", async () => {
    const { createQuizNavigationGate, QUIZ_NAVIGATION_COOLDOWN_MS } =
      await import("../../client/src/lib/wachstumsplanQuizNavigation");
    vi.useFakeTimers();
    try {
      const gate = createQuizNavigationGate();
      expect(gate.enter()).toBe(true);
      expect(gate.enter()).toBe(false);
      setTimeout(() => gate.release(), QUIZ_NAVIGATION_COOLDOWN_MS);
      vi.advanceTimersByTime(QUIZ_NAVIGATION_COOLDOWN_MS - 1);
      expect(gate.enter()).toBe(false);
      vi.advanceTimersByTime(1);
      expect(gate.enter()).toBe(true);
      gate.release();
      expect(gate.enter()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Explicit quiz corrections and selection behavior", () => {
  it("removes all deleted views and excludes them from group validation", () => {
    const removed = [
      "location",
      "sites",
      "coDecisionMakers",
      "onboardingOwner",
      "responseTime",
      "developmentTime",
      "offerName",
      "price",
      "additionalCosts",
      "sales",
      "capacity",
      "valueBasis",
      "recommendationProcess",
      "recommendations",
      "delegatedOwner",
    ];
    for (const key of removed) {
      expect(
        QUIZ_VIEWS.some(view => view.keys.includes(key as keyof GrowthAnswers))
      ).toBe(false);
      expect(QUIZ_GROUP_KEYS.flat()).not.toContain(key);
    }
    expect(restoreQuizView(QUIZ_VIEWS, 1, "location").id).toBe("website");
    expect(restoreQuizView(QUIZ_VIEWS, 2, "coDecisionMakers").id).toBe("role");
    expect(restoreQuizView(QUIZ_VIEWS, 3, "sites").id).toBe("therapistFte");
    expect(
      validate("goal", { location: "", sites: null, coDecisionMakers: "" })
    ).toEqual({});
  });

  it("uses separate yearly recruiting counts and current periods even on restored drafts", () => {
    expect(
      QUIZ_VIEWS.filter(view => view.group === 4).map(view => view.id)
    ).toEqual([
      "rooms",
      "viableWorkplace",
      "applications",
      "referralApplications",
      "interviews",
      "hires",
    ]);
    expect(QUIZ_VIEWS.find(view => view.id === "applications")?.title).toBe(
      "Wie viele Bewerbungen hast du in den letzten 12 Monaten erhalten?"
    );
    expect(
      QUIZ_VIEWS.find(view => view.id === "referralApplications")?.title
    ).toBe("Wie viele davon kamen über Empfehlungen?");
    expect(QUIZ_VIEWS.find(view => view.id === "hires")?.title).toContain(
      "letzten 12 Monaten"
    );
    expect(
      validate("referralApplications", {
        applications: 1,
        referralApplications: 2,
      })
    ).toHaveProperty("referralApplications");
    const prepared = prepareQuizAnswers({
      ...answers,
      recruitingPeriod: "month",
      financialPeriod: "month",
      developmentTime: "mehr-4",
      strategicHours: null,
    });
    expect(prepared.recruitingPeriod).toBe("12-months");
    expect(prepared.financialPeriod).toBe("3-month-average");
    expect(prepared.developmentTime).toBe("unklar");
    expect(prepared.strategicHours).toBeNull();
    expect(
      prepareQuizAnswers({ ...answers, strategicHours: 0 }).strategicHours
    ).toBe(0);
    expect(
      validate("numbersQuality", { numbersQuality: "schwankend" })
    ).toEqual({});
  });

  it("advances with the freshly chosen value, not the stale or missing answer", () => {
    const current = QUIZ_VIEWS[0];
    const gate = createQuizNavigationGate();
    const onAnswers = vi.fn(),
      onErrors = vi.fn(),
      onView = vi.fn();
    const stale = { ...answers, teamSize: undefined };
    expect(
      advanceQuizSelection({
        gate,
        answers: stale,
        contact,
        current,
        key: "teamSize",
        value: TEAM_SIZE_OPTIONS[4],
        onAnswers,
        onErrors,
        onView,
      })
    ).toBe(true);
    expect(onAnswers).toHaveBeenCalledWith({
      ...stale,
      teamSize: TEAM_SIZE_OPTIONS[4],
    });
    expect(onErrors).toHaveBeenCalledWith({});
    expect(onView).toHaveBeenCalledWith("website");
    expect(stale.teamSize).toBeUndefined();
    expect(gate.locked).toBe(true);
    expect(
      advanceQuizSelection({
        gate,
        answers,
        contact,
        current,
        key: "teamSize",
        value: TEAM_SIZE_OPTIONS[1],
        onAnswers,
        onErrors,
        onView,
      })
    ).toBe(false);
    expect(onView).toHaveBeenCalledTimes(1);
    gate.release();
    expect(
      advanceQuizSelection({
        gate,
        answers,
        contact,
        current,
        key: "teamSize",
        value: TEAM_SIZE_OPTIONS[1],
        onAnswers,
        onErrors,
        onView,
      })
    ).toBe(true);
    expect(onAnswers).toHaveBeenLastCalledWith({
      ...answers,
      teamSize: TEAM_SIZE_OPTIONS[1],
    });
  });

  it("preserves the real group boundary gate and never advances invalid or busy selections", () => {
    const current = QUIZ_VIEWS.find(view => view.id === "goal")!;
    const gate = createQuizNavigationGate();
    const onAnswers = vi.fn(),
      onErrors = vi.fn(),
      onView = vi.fn();
    const args = {
      gate,
      answers: { ...answers, role: undefined },
      contact,
      current,
      key: "goal" as const,
      value: answers.goal,
      onAnswers,
      onErrors,
      onView,
    };
    expect(advanceQuizSelection(args)).toBe(false);
    expect(onErrors).toHaveBeenCalledWith(
      expect.objectContaining({ role: expect.any(String) })
    );
    expect(onView).toHaveBeenCalledWith("role");
    expect(gate.locked).toBe(false);
    onView.mockClear();
    expect(
      advanceQuizSelection({
        ...args,
        answers,
        value: "invalid" as GrowthAnswers["goal"],
      })
    ).toBe(false);
    expect(onView).not.toHaveBeenCalled();
    onAnswers.mockClear();
    expect(advanceQuizSelection({ ...args, answers, busy: true })).toBe(false);
    expect(onAnswers).not.toHaveBeenCalled();
    expect(
      advanceQuizSelection({ ...args, current: QUIZ_VIEWS[0], key: "goal" })
    ).toBe(false);
  });

  it("never auto-advances checkbox groups, text, number fields or any contact permission", () => {
    for (const id of [
      "activities",
      "agencyTypes",
      "offers",
      "practiceName",
      "strategicHours",
      "contact-name",
      "contact-email",
      "contact-phone",
    ]) {
      const current = QUIZ_VIEWS.find(view => view.id === id)!;
      const onView = vi.fn(),
        onAnswers = vi.fn(),
        onErrors = vi.fn();
      expect(isQuizSingleSelectionView(current)).toBe(false);
      expect(
        advanceQuizSelection({
          gate: createQuizNavigationGate(),
          answers,
          contact,
          current,
          key: current.keys[0] || "goal",
          value: undefined,
          onAnswers,
          onErrors,
          onView,
        })
      ).toBe(false);
      expect(onAnswers).not.toHaveBeenCalled();
      expect(onView).not.toHaveBeenCalled();
    }
  });

  it("permits multiple checked answers across option pages and globally exclusive none", () => {
    const first =
      "Eine Stellenanzeige mit konkretem Wechselgrund veröffentlicht";
    const second = "Einen festen Empfehlungsablauf im Team eingeführt";
    let selected = updateQuizMultipleSelection(
      [],
      first,
      true,
      "Keine dieser Maßnahmen"
    );
    selected = updateQuizMultipleSelection(
      selected,
      second,
      true,
      "Keine dieser Maßnahmen"
    );
    expect(selected).toEqual([first, second]);
    selected = updateQuizMultipleSelection(
      selected,
      "Keine dieser Maßnahmen",
      true,
      "Keine dieser Maßnahmen"
    );
    expect(selected).toEqual(["Keine dieser Maßnahmen"]);
    selected = updateQuizMultipleSelection(
      selected,
      second,
      true,
      "Keine dieser Maßnahmen"
    );
    expect(selected).toEqual([second]);
    expect(
      updateQuizMultipleSelection(
        selected,
        second,
        false,
        "Keine dieser Maßnahmen"
      )
    ).toEqual([]);
    expect(validate("activities", { activities: [] })).toHaveProperty(
      "activities"
    );
    expect(
      validate("activities", { activities: ["Keine dieser Maßnahmen"] })
    ).toEqual({});
  });

  it.each([0, 1, 2, 3, 4])(
    "renders social proof variant %s without attaching stars to non-review claims",
    viewIndex => {
      const html = renderToStaticMarkup(
        createElement(QuizSocialProof, { viewIndex })
      );
      expect(html).toContain(
        [
          "Über 80 5-Sterne-Bewertungen",
          "Über 270 betreute Praxisinhaber",
          "Dreifach TÜV-zertifiziert",
          "Über 8.340 Menschen bei Live-Events von Felix &amp; Robin",
          "32 Video-Fallstudien von Praxisinhabern",
        ][viewIndex]
      );
      expect((html.match(/<img/g) || []).length).toBe(7);
      expect((html.match(/lucide-star/g) || []).length).toBe(
        viewIndex === 0 ? 5 : 0
      );
      expect(html).not.toMatch(/script|iframe/);
    }
  );

  it("renders restored long radio lists with their selected group visible, without auto advance", () => {
    const options = Array.from(
      { length: 7 },
      (_, index) => [String(index), `Antwort ${index}`] as const
    );
    const onSelect = vi.fn();
    const html = renderToStaticMarkup(
      createElement(SimpleSelectionCards, {
        name: "selfBottleneck",
        label: "Wo stockt es?",
        options,
        value: "6",
        onSelect,
      })
    );
    expect(html).not.toContain("<select");
    expect(html).toContain('value="6"');
    expect(html).toContain("checked=");
    expect(html).not.toContain("Vorherige Antworten");
    expect((html.match(/type="radio"/g) || []).length).toBe(7);
    expect(html).not.toContain("Weitere Antworten");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each([
    "agencySpend",
    "strategicHours",
    "strengths",
    "revenue",
    "profit",
    "numbersQuality",
    "activities",
    "activities",
    "activities",
    "contact-name",
  ])(
    "renders the current exact copy on %s without details or duplicated visible labels",
    id => {
      const view = QUIZ_VIEWS.find(view => view.id === id)!;
      vi.stubGlobal("sessionStorage", { getItem: () => id });
      vi.mocked(readGrowthDraft).mockReturnValue({
        answers,
        contact,
        step: view.group,
      });
      const html = renderToStaticMarkup(
        createElement(PraxisWachstumsplanStart)
      );
      expect(html).not.toMatch(/<details|<select|Websiteprüfung/);
      if (id === "agencySpend")
        expect(html).toContain("Reines Werbebudget bitte nicht dazurechnen.");
      if (id === "strategicHours") {
        expect(html).toContain("Ohne Backoffice, Buchhaltung und Abrechnung.");
        expect(html).toContain("In Stunden, z. B. 2,5");
        expect(html).toContain('max="168"');
        expect(html).toContain('step="any"');
      }
      if (id === "strengths")
        expect(html).toContain("neue Therapeuten durch Empfehlungen gewonnen");
      if (id === "numbersQuality") expect(html).toContain('value="schwankend"');
      if (id === "revenue" || id === "profit")
        expect(html).toContain("letzten 3 Monaten?");
      if (id === "activities") {
        expect(html).not.toMatch(
          /Mehr eigene Arbeit|Prozesse \/ Delegation|Neue Mitarbeiter \/ Recruiting|Sonstiges/
        );
        expect(html).toContain("letzten 90 Tagen konkret umgesetzt?");
      }
    }
  );
});

describe("Final shortened questionnaire contract", () => {
  it("clears every removed offer detail and recommendation-process answer on new quiz submissions", () => {
    const legacy = {
      ...answers,
      offerName: "Alter Kurs",
      price: 199,
      additionalCosts: 25,
      sales: 5,
      capacity: 10,
      valueBasis: "brutto" as const,
      recommendationProcess: "ja" as const,
    };
    const prepared = prepareQuizAnswers(legacy);
    expect(prepared).toMatchObject({
      offerName: "",
      price: null,
      additionalCosts: null,
      sales: null,
      capacity: null,
      valueBasis: "unklar",
      recommendationProcess: "unklar",
    });
    expect(QUIZ_GROUP_KEYS[10]).toEqual([]);
    expect(QUIZ_VIEWS.some(view => view.group === 10)).toBe(false);
    expect(QUIZ_GROUP_KEYS[11]).toEqual(["bookings"]);
    expect(legacy.price).toBe(199);
    expect(legacy.recommendationProcess).toBe("ja");
  });

  it("shows all eight concrete bottlenecks on one auto-advance view", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => "selfBottleneck" });
    vi.mocked(readGrowthDraft).mockReturnValue({ answers, contact, step: 12 });
    const html = renderToStaticMarkup(createElement(PraxisWachstumsplanStart));
    expect(QUIZ_VIEWS.find(view => view.id === "selfBottleneck")?.title).toBe(
      "Was ist aus deiner Sicht der größte Engpass deiner Praxis?"
    );
    expect(html).toContain(
      "Was ist aus deiner Sicht der größte Engpass deiner Praxis?"
    );
    expect(html).not.toContain("Was ist dein größter Praxisengpass?");
    expect((html.match(/type="radio"/g) || []).length).toBe(8);
    expect(html).toContain("Zu wenig Patienten (fehlende Nachfrage)");
    expect(html).toContain("Engpass noch unklar (ich brauche Orientierung)");
    expect(html).not.toMatch(
      /data-growth-quiz-next|Weitere Antworten|Weitere Auswahl|<select|<details/
    );
  });

  it("keeps every concrete agency service on one checkbox view with exact contract values", () => {
    vi.stubGlobal("sessionStorage", { getItem: () => "agencyTypes" });
    vi.mocked(readGrowthDraft).mockReturnValue({ answers, contact, step: 8 });
    const html = renderToStaticMarkup(createElement(PraxisWachstumsplanStart));
    expect((html.match(/type="checkbox"/g) || []).length).toBe(10);
    expect(html).toContain('value="GEO"');
    expect(html).toContain("GEO (Sichtbarkeit in KI-Suchen)");
    expect(html).toContain('value="Sonstige"');
    expect(html).toContain("Sonstige Dienstleistungen");
    expect(html).toContain("Website-Wartung");
    expect(html).toContain("Mitarbeiter- und Therapeutengewinnung");
    expect(html).toContain("data-growth-quiz-next");
    expect(html).not.toMatch(
      /Recruiting|Onboarding|Weitere Auswahl|<details|<select/
    );
  });

  it("restores former chunk and paired-field view ids to their current single-question view", () => {
    for (const [oldId, currentId, group] of [
      ["activities-2", "activities", 5],
      ["agencyTypes-3", "agencyTypes", 8],
      ["offers-1", "offers", 9],
      ["constraints-2", "targetGoal", 14],
      ["therapistFte-openFte", "therapistFte", 3],
      ["ownerTreatmentHours-ownerWorkHours", "ownerTreatmentHours", 6],
      ["developmentTime", "strategicHours", 6],
    ] as const)
      expect(restoreQuizView(QUIZ_VIEWS, group, oldId).id).toBe(currentId);
  });
});

describe("Bottleneck-specific mandatory reflection", () => {
  it.each([
    [
      "Zu wenig Patienten (fehlende Nachfrage)",
      "mehr Nachfrage und neue Patienten",
    ],
    ["Zu wenig Selbstzahlerumsatz (kassenabhängig)", "mehr Selbstzahlerumsatz"],
    [
      "Zu wenig passende Mitarbeiter (Fachkräftemangel)",
      "passende Therapeuten einzustellen",
    ],
    [
      "Zu viel eigene Behandlung (Zeit-gegen-Geld-Falle)",
      "Zeit-gegen-Geld-Falle auszubrechen",
    ],
    [
      "Keine Zeit für Praxisentwicklung (Tagesgeschäft)",
      "Zeit für die Weiterentwicklung",
    ],
    [
      "Fehlende Abläufe und Zuständigkeiten (Struktur fehlt)",
      "klare Abläufe und Zuständigkeiten",
    ],
    [
      "Keine Online-Umsätze (fehlendes Geschäftsmodell)",
      "Online-Umsätze aufzubauen",
    ],
    [
      "Engpass noch unklar (ich brauche Orientierung)",
      "deinen Praxisengpass zu lösen",
    ],
    ["Beliebiger gespeicherter Altwert", "deinen Praxisengpass zu lösen"],
  ])("derives the failed-attempt question for %s", (bottleneck, expected) => {
    const title = failedAttemptsQuizTitle(bottleneck);
    expect(title).toContain(expected);
    expect(
      getQuizViews({ ...answers, selfBottleneck: bottleneck }).find(
        view => view.id === "failedAttempts"
      )?.title
    ).toBe(title);
  });

  it("requires meaningful task and failed-attempt answers without auto advancing or making up attempts", () => {
    expect(validate("recurringTask", { recurringTask: "  " })).toHaveProperty(
      "recurringTask"
    );
    expect(
      validate("failedAttempts", { failedAttempts: "\n " })
    ).toHaveProperty("failedAttempts");
    expect(
      validate("failedAttempts", {
        failedAttempts: "Ich habe noch nichts versucht",
      })
    ).toEqual({});
    for (const id of ["recurringTask", "failedAttempts"]) {
      const view = getQuizViews(answers).find(view => view.id === id)!;
      vi.stubGlobal("sessionStorage", { getItem: () => id });
      vi.mocked(readGrowthDraft).mockReturnValue({
        answers,
        contact,
        step: view.group,
      });
      const html = renderToStaticMarkup(
        createElement(PraxisWachstumsplanStart)
      );
      expect(html).toContain("<textarea");
      expect(html).toContain("required=");
      expect(html).toContain("data-growth-quiz-next");
      expect(html).not.toContain('placeholder="Optional"');
      if (id === "recurringTask") {
        expect(html).toContain('rows="4"');
        expect(html).toContain("min-h-28 sm:min-h-36");
        expect(html).toContain(
          "Welche 1 bis 3 Aufgaben nerven dich im Alltag und bleiben trotzdem bei dir hängen?"
        );
      }
    }
    expect(QUIZ_VIEWS.some(view => view.keys.includes("delegatedOwner"))).toBe(
      false
    );
    expect(
      prepareQuizAnswers({ ...answers, delegatedOwner: "Altwert" })
        .delegatedOwner
    ).toBe("");
  });
});

describe("one concrete six-month goal instead of three numeric goals", () => {
  it("has one required text goal and removes all former target-number and timeframe questions", () => {
    for (const key of [
      "targetTreatmentHours",
      "targetExtraProfit",
      "targetNewFte",
      "targetPeriod",
    ] as const) {
      expect(QUIZ_VIEWS.some(view => view.keys.includes(key))).toBe(false);
      expect(restoreQuizView(QUIZ_VIEWS, 14, key).id).toBe("targetGoal");
    }
    expect(validate("targetGoal", { targetGoal: " " })).toHaveProperty(
      "targetGoal"
    );
    const view = getQuizViews(answers).find(view => view.id === "targetGoal")!;
    expect(view.title).toContain("in den nächsten 6 Monaten");
    vi.stubGlobal("sessionStorage", { getItem: () => "targetGoal" });
    vi.mocked(readGrowthDraft).mockReturnValue({ answers, contact, step: 14 });
    const html = renderToStaticMarkup(createElement(PraxisWachstumsplanStart));
    expect(html).toContain("<textarea");
    expect(html).toContain("required=");
    expect(html).not.toContain('type="number"');
    expect(
      prepareQuizAnswers({
        ...answers,
        targetTreatmentHours: 20,
        targetExtraProfit: 1000,
        targetNewFte: 2,
      })
    ).toMatchObject({
      targetTreatmentHours: null,
      targetExtraProfit: null,
      targetNewFte: null,
      targetPeriod: "6 Monate",
      targetGoal: answers.targetGoal,
    });
  });
});

describe("final effort and direct phone submission", () => {
  it("has effort instead of constraints, and only three contact questions", () => {
    expect(QUIZ_VIEWS.some(v => v.id === "constraints")).toBe(false);
    expect(QUIZ_VIEWS.filter(v => v.contactKey).map(v => v.contactKey)).toEqual(
      ["name", "email", "phone"]
    );
    expect(QUIZ_VIEWS.find(v => v.id === "ownSystem")?.title).toContain(
      "270 Praxisinhabern"
    );
    expect(QUIZ_VIEWS.find(v => v.id === "contact-name")?.title).toBe(
      "Wie dürfen wir dich nennen?"
    );
    const effort = QUIZ_VIEWS.find(v => v.id === "effort")!;
    expect(isQuizSingleSelectionView(effort)).toBe(true);
    expect(
      validate("contact-phone", {}, { ...contact, whatsappConsent: false })
    ).toHaveProperty("phone");
    const views = getQuizViews(answers);
    expect(isLastQuizView(views, views.at(-1)!)).toBe(true);
    expect(views.at(-1)?.id).toBe("contact-phone");
  });
});
