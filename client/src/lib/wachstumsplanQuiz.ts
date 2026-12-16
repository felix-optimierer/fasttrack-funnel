import type { GrowthAnswers } from "@shared/wachstumsplan";
import {
  normalizeGrowthWebsite,
  validateGrowthAnswers,
  validateGrowthContact,
  type GrowthDraft,
} from "./wachstumsplan";

type Key = keyof GrowthAnswers;
export type QuizContactKey = keyof GrowthDraft["contact"];
export type QuizView = {
  id: string;
  group: number;
  title: string;
  keys: Key[];
  contactKey?: QuizContactKey;
  optionOffset?: number;
  optionLimit?: number;
};

export const QUIZ_GROUP_KEYS: Key[][] = [
  ["teamSize"],
  ["practiceName", "location", "website"],
  ["role", "coDecisionMakers", "goal"],
  ["sites", "therapistFte", "openFte", "demand"],
  [
    "rooms",
    "viableWorkplace",
    "onboardingOwner",
    "applications",
    "interviews",
    "hires",
    "responseTime",
  ],
  ["activities", "strengths"],
  ["ownerTreatmentHours", "ownerWorkHours", "developmentTime"],
  ["revenue", "gkvPercent", "profit", "numbersQuality"],
  ["agencySpend", "agencyTypes"],
  ["offers"],
  ["offerName", "price", "additionalCosts", "sales", "capacity", "valueBasis"],
  ["recommendationProcess", "recommendations", "bookings"],
  ["selfBottleneck", "recurringTask", "delegatedOwner"],
  ["failedAttempts"],
  [
    "targetTreatmentHours",
    "targetExtraProfit",
    "targetNewFte",
    "targetPeriod",
    "constraints",
    "ownSystem",
    "extraContext",
  ],
  [],
];

function view(group: number, title: string, ...keys: Key[]): QuizView {
  return { id: keys.join("-"), group, title, keys };
}
function choices(
  group: number,
  key: Key,
  title: string,
  count: number
): QuizView[] {
  return Array.from({ length: Math.ceil(count / 3) }, (_, index) => ({
    id: `${key}-${index}`,
    group,
    title: index === 0 ? title : `Weitere Auswahl: ${title}`,
    keys: [key],
    optionOffset: index * 3,
    optionLimit: 3,
  }));
}

/** These are display pages, not new contractual questions or numbered steps. */
export const QUIZ_VIEWS: QuizView[] = [
  view(
    0,
    "Wie viele Mitarbeiter sind in deiner Praxis beschäftigt?",
    "teamSize"
  ),
  view(1, "Wie lautet deine öffentliche Praxis-Website?", "website"),
  view(1, "Wie heißt deine Praxis?", "practiceName"),
  view(1, "In welchem Ort / welcher Region liegt deine Praxis?", "location"),
  view(2, "Welche Rolle hast du in der Praxis?", "role"),
  view(2, "Wer muss wichtige Entscheidungen mittragen?", "coDecisionMakers"),
  view(2, "Was ist dein wichtigstes Ziel?", "goal"),
  view(3, "Wie viele Standorte hat deine Praxis?", "sites"),
  view(3, "Wie viel Therapeutenkapazität habt ihr?", "therapistFte", "openFte"),
  view(3, "Wie ist die aktuelle Patientennachfrage?", "demand"),
  view(4, "Sind passende Räume vorhanden?", "rooms"),
  view(
    4,
    "Ist der Arbeitsplatz wirtschaftlich tragfähig kalkuliert?",
    "viableWorkplace"
  ),
  view(
    4,
    "Gibt es eine verantwortliche Person für die Einarbeitung?",
    "onboardingOwner"
  ),
  view(
    4,
    "Wie lief das Recruiting im letzten Monat?",
    "applications",
    "interviews"
  ),
  view(
    4,
    "Wie viele Zusagen / Einstellungen gab es im letzten Monat?",
    "hires"
  ),
  view(4, "Wie schnell antwortet ihr auf Bewerbungen?", "responseTime"),
  ...choices(5, "activities", "Woran arbeitet ihr heute schon?", 7),
  view(5, "Was läuft bereits gut?", "strengths"),
  view(
    6,
    "Wie sieht deine eigene Arbeitswoche aus?",
    "ownerTreatmentHours",
    "ownerWorkHours"
  ),
  view(
    6,
    "Wie viel Entwicklungszeit kannst du reservieren?",
    "developmentTime"
  ),
  view(7, "Wie hoch ist dein monatlicher Praxisumsatz?", "revenue"),
  view(7, "Wie hoch ist der GKV-Heilmittelumsatz-Anteil?", "gkvPercent"),
  view(7, "Wie hoch ist dein monatliches Betriebsergebnis?", "profit"),
  view(7, "Wie verlässlich sind diese Zahlen?", "numbersQuality"),
  view(8, "Wie hoch sind deine monatlichen Agenturkosten?", "agencySpend"),
  ...choices(8, "agencyTypes", "Welche Dienstleistungen bezahlst du?", 6),
  ...choices(9, "offers", "Welche Zusatzangebote bestehen heute?", 5),
  view(10, "Welches Angebot betrachten wir konkret?", "offerName"),
  view(
    10,
    "Was kostet ein Verkauf deines Angebots?",
    "price",
    "additionalCosts"
  ),
  view(10, "Wie oft wird dein Angebot verkauft?", "sales", "capacity"),
  view(
    10,
    "Sind Preis und zusätzliche Kosten netto oder brutto?",
    "valueBasis"
  ),
  view(
    11,
    "Gibt es einen schriftlichen Empfehlungsablauf?",
    "recommendationProcess"
  ),
  view(
    11,
    "Wie oft wird empfohlen und gebucht?",
    "recommendations",
    "bookings"
  ),
  view(12, "Wo stockt es aus deiner Sicht?", "selfBottleneck"),
  view(12, "Welche Aufgabe bleibt an dir hängen?", "recurringTask"),
  view(12, "Wer ist dafür außer dir verantwortlich?", "delegatedOwner"),
  view(13, "Was hat bisher nicht wie erhofft funktioniert?", "failedAttempts"),
  view(
    14,
    "Wie viele Stunden möchtest du selbst behandeln?",
    "targetTreatmentHours"
  ),
  view(
    14,
    "Wie viel zusätzlichen Gewinn möchtest du erreichen?",
    "targetExtraProfit"
  ),
  view(14, "Wie viele neue Therapeuten möchtest du gewinnen?", "targetNewFte"),
  view(14, "Bis wann möchtest du deine Ziele erreichen?", "targetPeriod"),
  ...choices(14, "constraints", "Was muss bei der Umsetzung passen?", 7),
  view(
    14,
    "Bist du offen für ein eigenes System mit klaren Abläufen?",
    "ownSystem"
  ),
  view(14, "Was sollten wir sonst noch wissen?", "extraContext"),
  {
    id: "contact-name",
    group: 15,
    title: "Wie heißt du?",
    keys: [],
    contactKey: "name",
  },
  {
    id: "contact-email",
    group: 15,
    title: "Wie lautet deine E-Mail-Adresse?",
    keys: [],
    contactKey: "email",
  },
  {
    id: "contact-phone",
    group: 15,
    title: "An welche WhatsApp-Nummer können wir den Plan senden?",
    keys: [],
    contactKey: "phone",
  },
  {
    id: "contact-whatsappConsent",
    group: 15,
    title: "Dürfen wir dir deinen Plan über WhatsApp senden?",
    keys: [],
    contactKey: "whatsappConsent",
  },
  {
    id: "contact-followupConsent",
    group: 15,
    title: "Möchtest du deinen Plan mit uns besprechen?",
    keys: [],
    contactKey: "followupConsent",
  },
];

export function prepareQuizAnswers(
  answers: Partial<GrowthAnswers>
): Partial<GrowthAnswers> {
  const result = { ...answers };
  if (!(Number(result.openFte) > 0))
    Object.assign(result, {
      rooms: "unklar",
      viableWorkplace: "unklar",
      onboardingOwner: "unklar",
      applications: null,
      interviews: null,
      hires: null,
      responseTime: "unklar",
    });
  if (result.offers?.includes("Noch nichts"))
    Object.assign(result, {
      offerName: "",
      price: null,
      additionalCosts: null,
      sales: null,
      capacity: null,
      valueBasis: "unklar",
      recommendationProcess: "unklar",
      recommendations: null,
      bookings: null,
    });
  return result;
}
export function getQuizViews(answers: Partial<GrowthAnswers>): QuizView[] {
  const hasOffer = Boolean(
    answers.offers?.length && !answers.offers.includes("Noch nichts")
  );
  return QUIZ_VIEWS.filter(
    item =>
      !(item.group === 4 && !(Number(answers.openFte) > 0)) &&
      !([10, 11].includes(item.group) && !hasOffer)
  );
}
export function restoreQuizView(
  views: QuizView[],
  group: number,
  savedId?: string
): QuizView {
  return (
    views.find(item => item.id === savedId) ||
    views.find(item => item.group >= group) ||
    views[0]
  );
}
export function moveQuizView(
  views: QuizView[],
  current: QuizView,
  direction: -1 | 1
): QuizView {
  const position = Math.max(
    0,
    views.findIndex(item => item.id === current.id)
  );
  return views[Math.max(0, Math.min(views.length - 1, position + direction))];
}
export function isLastQuizView(views: QuizView[], current: QuizView): boolean {
  return current.id === views[views.length - 1].id;
}
export function quizViewForField(views: QuizView[], key: string): QuizView {
  return (
    views.find(
      item => item.keys.includes(key as Key) || item.contactKey === key
    ) || views[0]
  );
}

/** Validate visible fields only; re-run the original full-group gate at each group boundary. */
export function validateQuizView(
  answers: Partial<GrowthAnswers>,
  contact: GrowthDraft["contact"],
  views: QuizView[],
  current: QuizView
): Record<string, string> {
  if (current.contactKey) {
    const all = validateGrowthContact(contact).errors;
    return all[current.contactKey]
      ? { [current.contactKey]: all[current.contactKey] }
      : {};
  }
  const next = moveQuizView(views, current, 1);
  const groupComplete = next.group !== current.group;
  const keys = groupComplete ? QUIZ_GROUP_KEYS[current.group] : current.keys;
  const errors: Record<string, string> = {};
  const result = validateGrowthAnswers(prepareQuizAnswers(answers));
  if (!result.success)
    for (const issue of result.error.issues) {
      const key = String(issue.path[0]) as Key;
      if (keys.includes(key))
        errors[key] =
          issue.code === "custom"
            ? issue.message
            : "Bitte prüfe dieses Feld und wähle eine gültige Angabe.";
    }
  if (
    keys.includes("website") &&
    !normalizeGrowthWebsite(answers.website || "")
  )
    errors.website =
      "Bitte gib eine öffentliche Praxis-Website an, zum Beispiel https://deine-praxis.de.";
  for (const [key, message] of [
    [
      "activities",
      "Bitte wähle eine aktuelle Maßnahme oder Bisher keine konkrete Maßnahme.",
    ],
    ["agencyTypes", "Bitte wähle eine Agenturart oder Keine."],
    ["constraints", "Bitte wähle deine Grenze oder Keine besondere Grenze."],
  ] as const) {
    // Earlier option pages must allow reaching choices not yet displayed.
    const lastOptions =
      current.keys.includes(key) &&
      next.id !== current.id &&
      !next.keys.includes(key);
    if (
      ((groupComplete && keys.includes(key)) || lastOptions) &&
      !answers[key]?.length
    )
      errors[key] = message;
  }
  if (
    keys.includes("ownerTreatmentHours") &&
    answers.ownerTreatmentHours != null &&
    answers.ownerWorkHours != null &&
    answers.ownerTreatmentHours > answers.ownerWorkHours
  )
    errors.ownerTreatmentHours =
      "Behandlungsstunden dürfen nicht über deiner gesamten Arbeitszeit liegen.";
  if (
    (groupComplete || current.keys.includes("agencyTypes")) &&
    current.group === 8 &&
    answers.agencySpend != null &&
    answers.agencySpend > 0 &&
    answers.agencyTypes?.includes("Keine")
  )
    errors.agencyTypes =
      "Bitte gib an, welche Agenturen du bezahlst, oder korrigiere deine Agenturkosten.";
  // The shared schema requires offers; do not block before all their options are reachable.
  if (
    current.optionOffset !== undefined &&
    next.keys.includes(current.keys[0]) &&
    !answers.offers?.length &&
    current.keys.includes("offers")
  )
    delete errors.offers;
  return errors;
}
