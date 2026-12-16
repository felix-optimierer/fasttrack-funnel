import { describe, expect, it } from "vitest";
import {
  EMPTY_GROWTH_ANSWERS,
  growthAnswersSchema,
  type WebsiteAnalysis,
} from "../../shared/wachstumsplan";
import { parsePracticePage } from "./crawl";
import { enrichAnswersFromWebsite } from "./websiteAnswers";

const website = "https://praxis-domain.de/";
const answers = () => ({
  ...structuredClone(EMPTY_GROWTH_ANSWERS),
  practiceName: "Physio am Park",
  website,
  recurringTask: "Dienstplanung und Rückfragen",
  failedAttempts: "Bisher noch keine gezielte Maßnahme versucht.",
  targetGoal: "In 6 Monaten mehr freie Zeit und planbare Patientennachfrage.",
});
const analysis = (facts: WebsiteAnalysis["facts"] = []): WebsiteAnalysis => ({
  website,
  pages: [],
  facts,
  services: [],
  decisionMakers: [],
  teamObserved: null,
  reviews: null,
  visibility: { google: "Nicht gemessen", ai: "Nicht gemessen" },
  notes: [],
});

describe("website-derived answers without redundant questions", () => {
  it("extracts a structured public practice locality and explicit site count with source", () => {
    const page = parsePracticePage(
      `<main><h1>Physio am Park</h1><p>Wir betreiben 3 Standorte.</p></main><script type="application/ld+json">${JSON.stringify({ "@type": "MedicalBusiness", name: "Physio am Park", url: website, address: { streetAddress: "Hauptstraße 1", postalCode: "10115", addressLocality: "Berlin" } })}</script>`,
      website
    );
    const actual = enrichAnswersFromWebsite(answers(), analysis(page.facts));
    expect(actual.location).toBe("Berlin");
    expect(actual.sites).toBe(3);
    expect(page.facts).toContainEqual({
      label: "Praxisort laut Website",
      value: "Berlin",
      source: website,
      confidence: "belegt",
    });
  });
  it("extracts an address locality, not an agency credit or generic city mention", () => {
    const page = parsePracticePage(
      "<main><p>Ergotherapie in München</p></main><address>Hauptstraße 1, 10115 Berlin</address><footer>Webdesign: Agentur 80331 München</footer>",
      website
    );
    expect(
      enrichAnswersFromWebsite(answers(), analysis(page.facts)).location
    ).toBe("Berlin");
  });
  it("does not assume one site from one found address or fabricate missing names", () => {
    const actual = enrichAnswersFromWebsite(
      answers(),
      analysis([
        {
          label: "Praxisort laut Website",
          value: "Berlin",
          source: website,
          confidence: "belegt",
        },
      ])
    );
    expect(actual.sites).toBeNull();
    expect(actual.coDecisionMakers).toBe("");
    expect(enrichAnswersFromWebsite(answers(), null).location).toBe("");
  });
  it("does not adopt contradictory site counts or third-party city facts", () => {
    const facts: WebsiteAnalysis["facts"] = [
      {
        label: "Explizite Standortzahl laut Website",
        value: "2",
        source: website,
        confidence: "belegt",
      },
      {
        label: "Explizite Standortzahl laut Website",
        value: "3",
        source: website + "kontakt",
        confidence: "belegt",
      },
      {
        label: "Praxisort laut Website",
        value: "Fremdstadt",
        source: "https://agentur-domain.de/",
        confidence: "belegt",
      },
    ];
    expect(enrichAnswersFromWebsite(answers(), analysis(facts))).toMatchObject({
      location: "",
      sites: null,
    });
  });
  it("retains existing explicitly supplied legacy fields and does not mutate inputs", () => {
    const input = Object.freeze({
      ...answers(),
      location: "Kusel",
      sites: 2,
      coDecisionMakers: "Partnerin",
    });
    expect(enrichAnswersFromWebsite(input, analysis())).toMatchObject({
      location: "Kusel",
      sites: 2,
      coDecisionMakers: "Partnerin",
    });
  });
});

describe("updated answer contract", () => {
  it("requires current recurring tasks and failed attempts while retaining historical monthly records", () => {
    for (const key of [
      "recurringTask",
      "failedAttempts",
      "targetGoal",
    ] as const) {
      const current = growthAnswersSchema.safeParse({
        ...answers(),
        [key]: "  ",
      });
      expect(current.success).toBe(false);
      if (!current.success)
        expect(current.error.issues.some(issue => issue.path[0] === key)).toBe(
          true
        );
      expect(
        growthAnswersSchema.safeParse({
          ...answers(),
          [key]: "",
          financialPeriod: "month",
        }).success
      ).toBe(true);
    }
  });
  it("accepts removed questions as missing and preserves unknown, not single-site defaults", () => {
    const {
      location,
      sites,
      coDecisionMakers,
      onboardingOwner,
      responseTime,
      ...current
    } = answers();
    const actual = growthAnswersSchema.parse(current);
    expect(actual).toMatchObject({
      location: "",
      sites: null,
      coDecisionMakers: "",
      onboardingOwner: "unklar",
      responseTime: "unklar",
    });
  });
  it("accepts exact strategic hours, fluctuating three-month averages and specific agency services", () => {
    const actual = growthAnswersSchema.parse({
      ...answers(),
      strategicHours: 2.5,
      numbersQuality: "schwankend",
      agencyTypes: [
        "SEO",
        "GEO",
        "Website-Erstellung",
        "Website-Wartung",
        "Social Media",
        "Mitarbeiter- und Therapeutengewinnung",
      ],
    });
    expect(actual).toMatchObject({
      strategicHours: 2.5,
      numbersQuality: "schwankend",
      recruitingPeriod: "12-months",
      financialPeriod: "3-month-average",
    });
  });
  it("does not relabel historical monthly answers as annual or three-month data", () => {
    const { recruitingPeriod, financialPeriod, ...legacy } = answers();
    expect(growthAnswersSchema.parse(legacy)).toMatchObject({
      recruitingPeriod: "month",
      financialPeriod: "month",
    });
  });
  it("refuses referral counts exceeding total applications and impossible strategic hours", () => {
    expect(
      growthAnswersSchema.safeParse({
        ...answers(),
        applications: 4,
        referralApplications: 5,
      }).success
    ).toBe(false);
    expect(
      growthAnswersSchema.safeParse({ ...answers(), strategicHours: -1 })
        .success
    ).toBe(false);
    expect(
      growthAnswersSchema.safeParse({ ...answers(), strategicHours: 169 })
        .success
    ).toBe(false);
    expect(
      growthAnswersSchema.safeParse({
        ...answers(),
        applications: null,
        referralApplications: 2,
        strategicHours: 0,
      }).success
    ).toBe(true);
  });
});
