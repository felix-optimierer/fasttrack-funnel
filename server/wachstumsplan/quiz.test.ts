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
} from "../../client/src/lib/wachstumsplanQuiz";
import { readGrowthDraft } from "../../client/src/lib/wachstumsplan";
import PraxisWachstumsplanStart from "../../client/src/pages/PraxisWachstumsplanStart";

vi.mock("wouter", () => ({
  useLocation: () => ["/praxis-wachstumsplan/start", vi.fn()],
}));
vi.mock("../../client/src/lib/wachstumsplan", async importOriginal => ({
  ...(await importOriginal<
    typeof import("../../client/src/lib/wachstumsplan")
  >()),
  readGrowthDraft: vi.fn(),
  readGrowthSession: () => null,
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
  location: "Nürnberg",
  website: "https://example.test/",
  openFte: 1,
  offers: ["Selbstzahlerleistungen vor Ort"],
  activities: ["Bisher keine konkrete Maßnahme"],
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
  it("covers all original answer fields without assigning a field to a different group", () => {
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
      new Set(Object.keys(EMPTY_GROWTH_ANSWERS))
    );
  });
  it("puts the required website immediately after the exact first team question", () => {
    expect(QUIZ_VIEWS[0].title).toBe(
      "Wie viele Mitarbeiter sind in deiner Praxis beschäftigt?"
    );
    expect(QUIZ_VIEWS[1].keys).toEqual(["website"]);
    expect(QUIZ_VIEWS[1].group).toBe(1);
  });
  it("uses no more than three related inputs or three options per display page", () => {
    for (const item of QUIZ_VIEWS) {
      expect(item.keys.length).toBeLessThanOrEqual(3);
      if (item.optionOffset !== undefined) expect(item.optionLimit).toBe(3);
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
    expect(getQuizViews(answers)).toEqual(QUIZ_VIEWS);
    expect(
      getQuizViews({ ...answers, openFte: 0 }).some(item => item.group === 4)
    ).toBe(false);
  });
  it("has separate name, email, phone, transactional and voluntary permission pages; only the last submits", () => {
    expect(
      QUIZ_VIEWS.filter(item => item.group === 15).map(item => item.contactKey)
    ).toEqual(["name", "email", "phone", "whatsappConsent", "followupConsent"]);
    const views = getQuizViews(answers);
    expect(
      views.filter(item => isLastQuizView(views, item)).map(item => item.id)
    ).toEqual(["contact-followupConsent"]);
  });
  it("retains same-group display location on reload and supports legacy group-only drafts", () => {
    expect(restoreQuizView(QUIZ_VIEWS, 14, "targetExtraProfit").id).toBe(
      "targetExtraProfit"
    );
    expect(restoreQuizView(QUIZ_VIEWS, 14).id).toBe("targetTreatmentHours");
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
    expect(next.id).toBe("activities-0");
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
    expect(prepareQuizAnswers({ ...answers, sales: 0 }).sales).toBe(0);
    expect(growthAnswersSchema.safeParse(prepared).success).toBe(true);
  });
});

describe("Quiz intermediate and original full-group validation", () => {
  it("validates website before yet-unanswered practice name/location and still gates the group boundary", () => {
    expect(validate("website", { practiceName: "", location: "" })).toEqual({});
    expect(validate("website", { website: "" })).toHaveProperty("website");
    expect(validate("location", { practiceName: "" })).toHaveProperty(
      "practiceName"
    );
  });
  it("does not block role because goal is still unanswered", () => {
    expect(validate("role", { goal: undefined })).toEqual({});
    expect(validate("goal", { role: undefined })).toHaveProperty("role");
  });
  it.each(["activities", "agencyTypes", "offers", "constraints"] as const)(
    "lets every %s option be reached before requiring a selection",
    key => {
      const ids = QUIZ_VIEWS.filter(item => item.keys.includes(key)).map(
        item => item.id
      );
      for (const id of ids.slice(0, -1))
        expect(validate(id, { [key]: [] })).toEqual({});
      expect(validate(ids.at(-1)!, { [key]: [] })).toHaveProperty(key);
    }
  );
  it("retains group-level required selections even at a later optional field", () => {
    expect(validate("strengths", { activities: [] })).toHaveProperty(
      "activities"
    );
    expect(validate("extraContext", { constraints: [] })).toHaveProperty(
      "constraints"
    );
  });
  it("keeps working-hours contradictions and paid-agency contradictions", () => {
    expect(
      validate("ownerTreatmentHours-ownerWorkHours", {
        ownerTreatmentHours: 50,
        ownerWorkHours: 40,
      })
    ).toHaveProperty("ownerTreatmentHours");
    expect(
      validate("developmentTime", {
        ownerTreatmentHours: 50,
        ownerWorkHours: 40,
      })
    ).toHaveProperty("ownerTreatmentHours");
    expect(
      validate("agencyTypes-1", { agencySpend: 200, agencyTypes: ["Keine"] })
    ).toHaveProperty("agencyTypes");
  });
  it("keeps optional unknowns permitted and rejects invalid numeric values on their view", () => {
    expect(validate("revenue", { revenue: null })).toEqual({});
    expect(validate("revenue", { revenue: 0 })).toEqual({});
    expect(validate("revenue", { revenue: -1 })).toHaveProperty("revenue");
    expect(validate("sites", { sites: undefined })).toHaveProperty("sites");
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
      validate(
        "contact-whatsappConsent",
        {},
        { ...contact, whatsappConsent: false }
      )
    ).toHaveProperty("whatsappConsent");
    expect(
      validate(
        "contact-followupConsent",
        {},
        { ...contact, followupConsent: false }
      )
    ).toEqual({});
  });
  it("routes validation errors back to the exact input or first option page", () => {
    expect(quizViewForField(QUIZ_VIEWS, "phone").id).toBe("contact-phone");
    expect(quizViewForField(QUIZ_VIEWS, "constraints").id).toBe(
      "constraints-0"
    );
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
      expect(html).toContain("data-growth-quiz-next");
      expect(html).toContain("data-growth-quiz-proof");
      expect(html).toContain("Über 80 5-Sterne-Bewertungen");
      expect(html).not.toMatch(
        /progressbar|aria-valuenow|Schritt \d|6–9|iframe|overflow-hidden/
      );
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
      expect((html.match(/type="checkbox"/g) || []).length).toBeLessThanOrEqual(
        3
      );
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
