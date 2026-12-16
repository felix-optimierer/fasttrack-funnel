import { z } from "zod";

export const TEAM_SIZE_OPTIONS = [
  "Ich bin aktuell alleine in meiner Praxis (One-Man-Show)",
  "1-4 Mitarbeiter (Kleine Praxis)",
  "5-8 Mitarbeiter (Mittelgroße Praxis)",
  "9-20 Mitarbeiter (Große Praxis)",
  "Über 20 Mitarbeiter (Sehr große Praxis / MVZ)",
] as const;
export const GOAL_OPTIONS = [
  "Mehr Gewinn bei weniger Behandlungsstunden",
  "Passende Therapeuten gewinnen",
  "Kostenoptimierte Online-Umsätze aufbauen",
  "Mein Team soll Transformationsangebote empfehlen",
  "Patientenfreier Freitag und weniger Organisationsaufgaben",
] as const;
const numberOrUnknown = z.number().finite().min(0).max(10000000).nullable();
const count = z.number().finite().min(0).max(500).nullable();
const choice = z.enum(["ja", "nein", "unklar"]);
const short = z.string().max(600);
export const growthAnswersSchema = z
  .object({
    teamSize: z.enum(TEAM_SIZE_OPTIONS),
    practiceName: z.string().trim().min(1).max(200),
    location: z.string().trim().max(200).default(""),
    website: z.string().trim().min(3).max(1000),
    role: z.enum([
      "inhaber",
      "mitinhaber",
      "geschaeftsfuehrung",
      "team",
      "sonstige",
    ]),
    coDecisionMakers: short.default(""),
    goal: z.enum(GOAL_OPTIONS),
    sites: z.number().int().min(1).max(100).nullable().default(null),
    therapistFte: count,
    openFte: count,
    demand: z.enum(["niedrig", "passend", "ueber-kapazitaet", "unklar"]),
    rooms: choice,
    viableWorkplace: choice,
    onboardingOwner: choice.default("unklar"),
    applications: count,
    referralApplications: count.default(null),
    recruitingPeriod: z.enum(["month", "12-months"]).default("month"),
    interviews: count,
    hires: count,
    responseTime: z
      .enum(["unter-24h", "1-3-tage", "mehr-3-tage", "unklar"])
      .default("unklar"),
    ownerTreatmentHours: z.number().min(0).max(168).nullable(),
    ownerWorkHours: z.number().min(0).max(168).nullable(),
    strategicHours: z.number().min(0).max(168).nullable().default(null),
    developmentTime: z.enum([
      "keine",
      "unter-1",
      "1-2",
      "3-4",
      "mehr-4",
      "unklar",
    ]),
    revenue: numberOrUnknown,
    gkvPercent: z.number().min(0).max(100).nullable(),
    profit: z.number().min(-1000000).max(10000000).nullable(),
    numbersQuality: z.enum([
      "tatsaechlich",
      "geschaetzt",
      "schwankend",
      "unbekannt",
    ]),
    financialPeriod: z.enum(["month", "3-month-average"]).default("month"),
    agencySpend: numberOrUnknown,
    agencyTypes: z
      .array(
        z.enum([
          "Marketing",
          "Website",
          "Recruiting",
          "SEO",
          "GEO",
          "Website-Erstellung",
          "Website-Wartung",
          "Social Media",
          "Suchmaschinenwerbung",
          "Werbeanzeigen",
          "Mitarbeiter- und Therapeutengewinnung",
          "Sonstige",
          "Keine",
        ])
      )
      .max(13),
    offers: z
      .array(
        z.enum([
          "Noch nichts",
          "Selbstzahlerleistungen vor Ort",
          "Praeventions-/Onlinekurse",
          "Online-/Hybridbetreuung",
          "Andere digitale Angebote",
        ])
      )
      .min(1)
      .max(5),
    offerName: short.default(""),
    price: numberOrUnknown.default(null),
    additionalCosts: numberOrUnknown.default(null),
    sales: count.default(null),
    capacity: count.default(null),
    valueBasis: z.enum(["netto", "brutto", "unklar"]).default("unklar"),
    recommendationProcess: choice.default("unklar"),
    recommendations: count.default(null),
    bookings: count,
    activities: z.array(short).max(8),
    strengths: short,
    selfBottleneck: short,
    recurringTask: short,
    delegatedOwner: short.default(""),
    failedAttempts: z.string().max(1600),
    targetTreatmentHours: z.number().min(0).max(168).nullable().default(null),
    targetExtraProfit: numberOrUnknown.default(null),
    targetNewFte: count.default(null),
    targetPeriod: short.default(""),
    targetGoal: z.string().max(1600).default(""),
    effort: z
      .enum(["klein", "regelmaessig", "konsequent", "unklar"])
      .default("unklar"),
    constraints: z.array(short).max(8).default([]),
    ownSystem: choice,
    extraContext: z.string().max(1600),
  })
  .superRefine((v, ctx) => {
    // Current quiz requires these answers; historic monthly records remain readable.
    if (v.financialPeriod === "3-month-average") {
      for (const [key, message] of [
        [
          "recurringTask",
          "Bitte nenne 1 bis 3 Aufgaben, die im Alltag bei dir hängen bleiben.",
        ],
        [
          "failedAttempts",
          "Bitte beschreibe, was bisher nicht funktioniert hat. Falls du noch nichts versucht hast, gib das kurz an.",
        ],
        [
          "targetGoal",
          "Bitte beschreibe das konkrete Ziel, das du in den nächsten 6 Monaten erreichen möchtest.",
        ],
      ] as const) {
        if (!v[key].trim())
          ctx.addIssue({ code: "custom", path: [key], message });
      }
    }
    if (
      v.referralApplications !== null &&
      v.applications !== null &&
      v.referralApplications > v.applications
    )
      ctx.addIssue({
        code: "custom",
        path: ["referralApplications"],
        message:
          "Bewerbungen über Empfehlungen dürfen nicht über der Gesamtzahl der Bewerbungen liegen.",
      });
    if (
      v.ownerTreatmentHours !== null &&
      v.ownerWorkHours !== null &&
      v.ownerTreatmentHours > v.ownerWorkHours
    )
      ctx.addIssue({
        code: "custom",
        path: ["ownerTreatmentHours"],
        message:
          "Behandlungsstunden dürfen nicht über deiner gesamten Arbeitszeit liegen.",
      });
    if (v.offers.includes("Noch nichts") && v.offers.length > 1)
      ctx.addIssue({
        code: "custom",
        path: ["offers"],
        message: "Wähle entweder vorhandene Angebote oder Noch nichts.",
      });
    if (v.agencyTypes.includes("Keine") && v.agencyTypes.length > 1)
      ctx.addIssue({
        code: "custom",
        path: ["agencyTypes"],
        message: "Keine kann nicht mit Agenturarten kombiniert werden.",
      });
    if (
      v.agencySpend !== null &&
      v.agencySpend > 0 &&
      v.agencyTypes.includes("Keine")
    )
      ctx.addIssue({
        code: "custom",
        path: ["agencyTypes"],
        message: "Bitte gib an, welche Agenturen du bezahlst.",
      });
  });
export type GrowthAnswers = z.infer<typeof growthAnswersSchema>;
export const EMPTY_GROWTH_ANSWERS: GrowthAnswers = {
  teamSize: TEAM_SIZE_OPTIONS[0],
  practiceName: "",
  location: "",
  website: "",
  role: "inhaber",
  coDecisionMakers: "",
  goal: GOAL_OPTIONS[0],
  sites: null,
  therapistFte: null,
  openFte: null,
  demand: "unklar",
  rooms: "unklar",
  viableWorkplace: "unklar",
  onboardingOwner: "unklar",
  applications: null,
  referralApplications: null,
  recruitingPeriod: "12-months",
  interviews: null,
  hires: null,
  responseTime: "unklar",
  ownerTreatmentHours: null,
  ownerWorkHours: null,
  strategicHours: null,
  developmentTime: "unklar",
  revenue: null,
  gkvPercent: null,
  profit: null,
  numbersQuality: "unbekannt",
  financialPeriod: "3-month-average",
  agencySpend: null,
  agencyTypes: [],
  offers: ["Noch nichts"],
  offerName: "",
  price: null,
  additionalCosts: null,
  sales: null,
  capacity: null,
  valueBasis: "unklar",
  recommendationProcess: "unklar",
  recommendations: null,
  bookings: null,
  activities: [],
  strengths: "",
  selfBottleneck: "",
  recurringTask: "",
  delegatedOwner: "",
  failedAttempts: "",
  targetTreatmentHours: null,
  targetExtraProfit: null,
  targetNewFte: null,
  targetPeriod: "",
  targetGoal: "",
  effort: "unklar",
  constraints: [],
  ownSystem: "unklar",
  extraContext: "",
};
export const growthContactSchema = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.email().max(320),
  phone: z.string().trim().min(6).max(40),
  whatsappConsent: z.literal(true),
  followupConsent: z.boolean().default(false),
});
export type GrowthContact = z.infer<typeof growthContactSchema>;
export const growthTrackingSchema = z.object({
  utmSource: z.string().max(255).optional(),
  utmMedium: z.string().max(255).optional(),
  utmCampaign: z.string().max(255).optional(),
  utmTerm: z.string().max(255).optional(),
  utmContent: z.string().max(255).optional(),
  referrer: z.string().max(2048).optional(),
  fbclid: z.string().max(512).optional(),
});
export type GrowthTracking = z.infer<typeof growthTrackingSchema>;

export type WebsiteFact = {
  label: string;
  value: string;
  source: string;
  confidence: "belegt" | "hinweis";
};
export type WebsiteAnalysis = {
  website: string;
  pages: { url: string; title: string }[];
  facts: WebsiteFact[];
  services: string[];
  decisionMakers: string[];
  teamObserved: number | null;
  reviews: {
    count: number | null;
    average: number | null;
    source: string;
    origin: "Websiteangabe" | "Google";
  } | null;
  visibility: { google: string; ai: string };
  notes: string[];
};
export type GrowthPlan = {
  knowledgeVersion: string;
  goal: string;
  bottleneck: { id: string; title: string; reason: string };
  economics: {
    text: string;
    contributionPerSale: number | null;
    requiredSales: number | null;
  };
  levers: { title: string; action: string; owner: string; metric: string }[];
  weeks: { week: number; action: string; metric: string }[];
  defer: string[];
  offer: string;
  nextStep: string;
  decisionInvite: string;
  aiSummary?: string;
};
export type GrowthStatus = {
  id: string;
  crawlStatus: "pending" | "running" | "ready" | "failed";
  planStatus: "draft" | "generating" | "ready" | "failed";
  deliveryStatus:
    | "not_requested"
    | "not_configured"
    | "pending"
    | "accepted"
    | "delivered"
    | "failed"
    | "uncertain";
  analysis: WebsiteAnalysis | null;
  plan: GrowthPlan | null;
  message: string;
  whatsappChatUrl: string;
  expiresAt: string;
};
export type GrowthSession = { id: string; accessToken: string };
// API: POST /api/wachstumsplan/start { website }, returns GrowthSession.
// Bearer accessToken required for POST /:id/submit {answers,contact,tracking},
// GET /:id/status and POST /:id/retry (returns GrowthStatus).
// Private plan URLs carry id and accessToken only in the fragment, never query parameters.
