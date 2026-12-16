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
};

export const QUIZ_GROUP_KEYS: Key[][] = [
  ["teamSize"],
  ["practiceName", "website"],
  ["role", "goal"],
  ["therapistFte", "openFte", "demand"],
  [
    "rooms",
    "viableWorkplace",
    "applications",
    "referralApplications",
    "interviews",
    "hires",
  ],
  ["activities", "strengths"],
  ["ownerTreatmentHours", "ownerWorkHours", "strategicHours"],
  ["revenue", "gkvPercent", "profit", "numbersQuality"],
  ["agencySpend", "agencyTypes"],
  ["offers"],
  [],
  ["bookings"],
  ["selfBottleneck", "recurringTask"],
  ["failedAttempts"],
  ["targetGoal", "effort", "ownSystem", "extraContext"],
  [],
];

function view(group: number, title: string, ...keys: Key[]): QuizView {
  return { id: keys.join("-"), group, title, keys };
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
  view(2, "Welche Rolle hast du in der Praxis?", "role"),
  view(2, "Was ist dein wichtigstes Ziel?", "goal"),
  view(
    3,
    "Wie viele angestellte Therapeuten arbeiten in deiner Praxis, umgerechnet auf Vollzeitstellen (FTE)?",
    "therapistFte"
  ),
  view(
    3,
    "Wie viele Therapeutenstellen sind offen oder werden absehbar frei, umgerechnet auf Vollzeitstellen (FTE)?",
    "openFte"
  ),
  view(3, "Wie ist die aktuelle Patientennachfrage?", "demand"),
  view(
    4,
    "Hast du genügend Behandlungsräume, um zusätzliche Therapeuten beschäftigen zu können?",
    "rooms"
  ),
  view(
    4,
    "Ist der Arbeitsplatz wirtschaftlich tragfähig kalkuliert?",
    "viableWorkplace"
  ),
  view(
    4,
    "Wie viele Bewerbungen hast du in den letzten 12 Monaten erhalten?",
    "applications"
  ),
  view(4, "Wie viele davon kamen über Empfehlungen?", "referralApplications"),
  view(
    4,
    "Wie viele Bewerbungsgespräche gab es in den letzten 12 Monaten?",
    "interviews"
  ),
  view(
    4,
    "Wie viele Zusagen / Einstellungen gab es in den letzten 12 Monaten?",
    "hires"
  ),
  view(
    5,
    "Was habt ihr in den letzten 90 Tagen konkret umgesetzt?",
    "activities"
  ),
  view(
    5,
    "Welche konkrete Maßnahme hat deiner Praxis zuletzt nachweislich geholfen?",
    "strengths"
  ),
  view(
    6,
    "Wie viele Stunden pro Woche behandelst du selbst?",
    "ownerTreatmentHours"
  ),
  view(
    6,
    "Wie viele Stunden pro Woche arbeitest du insgesamt?",
    "ownerWorkHours"
  ),
  view(
    6,
    "Wie viele Stunden pro Woche arbeitest du strategisch an der Weiterentwicklung deiner Praxis?",
    "strategicHours"
  ),
  view(
    7,
    "Wie hoch war dein durchschnittlicher Monatsumsatz in den letzten 3 Monaten?",
    "revenue"
  ),
  view(7, "Wie hoch ist der GKV-Heilmittelumsatz-Anteil?", "gkvPercent"),
  view(
    7,
    "Wie hoch war dein durchschnittliches monatliches Betriebsergebnis in den letzten 3 Monaten?",
    "profit"
  ),
  view(7, "Wie verlässlich sind diese Zahlen?", "numbersQuality"),
  view(8, "Wie hoch sind deine monatlichen Agenturkosten?", "agencySpend"),
  view(8, "Welche Dienstleistungen bezahlst du?", "agencyTypes"),
  view(9, "Welche Zusatzangebote bestehen heute?", "offers"),
  view(
    11,
    "Wie viele Buchungen sind im letzten Monat aus Empfehlungen entstanden?",
    "bookings"
  ),
  view(
    12,
    "Was ist aus deiner Sicht der größte Engpass deiner Praxis?",
    "selfBottleneck"
  ),
  view(
    12,
    "Welche 1 bis 3 Aufgaben nerven dich im Alltag und bleiben trotzdem bei dir hängen?",
    "recurringTask"
  ),
  view(13, "Was hat bisher nicht wie erhofft funktioniert?", "failedAttempts"),
  view(
    14,
    "Wenn du durch die Unterstützung von PhysioFreiheit ein einziges Ziel in den nächsten 6 Monaten mit deiner Praxis sicher erreichen könntest, welches wäre das? (Gerne konkret)",
    "targetGoal"
  ),
  view(
    14,
    "Wie viel Einsatz bist du bereit, für dieses Ziel zu geben?",
    "effort"
  ),
  view(
    14,
    "Bist du offen dafür, bewährte Systeme zu nutzen, die schon über 270 Praxisinhabern vor dir geholfen haben?",
    "ownSystem"
  ),
  view(14, "Was sollten wir sonst noch wissen?", "extraContext"),
  {
    id: "contact-name",
    group: 15,
    title: "Wie dürfen wir dich nennen?",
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
    title:
      "An welche WhatsApp-Nummer dürfen wir deinen individualisierten Wachstumsplan senden, sobald er fertig erstellt ist?",
    keys: [],
    contactKey: "phone",
  },
];

const SINGLE_SELECTION_KEYS: Key[] = [
  "teamSize",
  "role",
  "goal",
  "demand",
  "rooms",
  "viableWorkplace",
  "numbersQuality",
  "selfBottleneck",
  "ownSystem",
  "effort",
];

/** Only explicit radio choices advance; never text, checkbox groups or contact/consent. */
export function isQuizSingleSelectionView(current: QuizView): boolean {
  return (
    !current.contactKey &&
    current.keys.length === 1 &&
    SINGLE_SELECTION_KEYS.includes(current.keys[0])
  );
}

export function prepareQuizAnswers(
  answers: Partial<GrowthAnswers>
): Partial<GrowthAnswers> {
  const result: Partial<GrowthAnswers> = {
    ...answers,
    recruitingPeriod: "12-months",
    financialPeriod: "3-month-average",
    onboardingOwner: "unklar",
    responseTime: "unklar",
    developmentTime: "unklar",
    offerName: "",
    additionalCosts: null,
    price: null,
    sales: null,
    capacity: null,
    valueBasis: "unklar",
    recommendationProcess: "unklar",
    recommendations: null,
    delegatedOwner: "",
    targetTreatmentHours: null,
    targetExtraProfit: null,
    targetNewFte: null,
    targetPeriod: "6 Monate",
    constraints: [],
  };
  if (!(Number(result.openFte) > 0))
    Object.assign(result, {
      rooms: "unklar",
      viableWorkplace: "unklar",
      onboardingOwner: "unklar",
      applications: null,
      referralApplications: null,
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
export function failedAttemptsQuizTitle(
  bottleneck: string | undefined
): string {
  if (
    bottleneck?.startsWith("Zu wenig Patienten") ||
    bottleneck === "Zu wenig passende Patienten"
  )
    return "Was hat bisher nicht funktioniert, um mehr Nachfrage und neue Patienten zu gewinnen?";
  if (
    bottleneck?.startsWith("Zu wenig passende Mitarbeiter") ||
    bottleneck?.startsWith("Zu wenig passende Therapeuten")
  )
    return "Was hat bisher nicht funktioniert, um passende Therapeuten einzustellen?";
  if (
    bottleneck?.startsWith("Zu wenig Selbstzahlerumsatz") ||
    bottleneck?.startsWith("Praxis voll")
  )
    return "Was hat bisher nicht funktioniert, um mehr Selbstzahlerumsatz zu erzielen?";
  if (
    bottleneck?.startsWith("Zu viel eigene Behandlung") ||
    bottleneck?.startsWith("Für mehr Umsatz")
  )
    return "Was hat bisher nicht funktioniert, um weniger selbst zu behandeln und aus der Zeit-gegen-Geld-Falle auszubrechen?";
  if (
    bottleneck?.startsWith("Keine Zeit für Praxisentwicklung") ||
    bottleneck?.startsWith("Ich bin im Tagesgeschäft")
  )
    return "Was hat bisher nicht funktioniert, um Zeit für die Weiterentwicklung deiner Praxis zu gewinnen?";
  if (
    bottleneck?.startsWith("Fehlende Abläufe") ||
    bottleneck?.startsWith("Fehlende klare Abläufe")
  )
    return "Was hat bisher nicht funktioniert, um klare Abläufe und Zuständigkeiten aufzubauen?";
  if (
    bottleneck?.startsWith("Keine Online-Umsätze") ||
    bottleneck?.startsWith("Ich weiß nicht, wie ich kassenunabhängige")
  )
    return "Was hat bisher nicht funktioniert, um Online-Umsätze aufzubauen?";
  return "Was hast du bisher versucht, um deinen Praxisengpass zu lösen, und was hat nicht funktioniert?";
}

export function getQuizViews(answers: Partial<GrowthAnswers>): QuizView[] {
  const hasOffer = Boolean(
    answers.offers?.length && !answers.offers.includes("Noch nichts")
  );
  return QUIZ_VIEWS.filter(
    item =>
      !(item.group === 4 && !(Number(answers.openFte) > 0)) &&
      !([10, 11].includes(item.group) && !hasOffer)
  ).map(item =>
    item.id === "failedAttempts"
      ? { ...item, title: failedAttemptsQuizTitle(answers.selfBottleneck) }
      : item
  );
}
export function restoreQuizView(
  views: QuizView[],
  group: number,
  savedId?: string
): QuizView {
  const restoredId =
    savedId &&
    [
      "targetTreatmentHours",
      "targetExtraProfit",
      "targetNewFte",
      "targetPeriod",
    ].includes(savedId)
      ? "targetGoal"
      : savedId;
  const legacyId = restoredId?.replace(
    /^(activities|agencyTypes|offers|constraints)-\d+$/,
    "$1"
  );
  const splitId =
    legacyId === "therapistFte-openFte"
      ? "therapistFte"
      : legacyId === "ownerTreatmentHours-ownerWorkHours"
        ? "ownerTreatmentHours"
        : legacyId === "price-additionalCosts"
          ? "price"
          : legacyId === "sales-capacity"
            ? "sales"
            : legacyId === "recommendations-bookings"
              ? "recommendations"
              : legacyId === "developmentTime"
                ? "strategicHours"
                : legacyId;
  return (
    views.find(item => item.id === splitId) ||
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
    if (current.contactKey === "phone" && all.whatsappConsent)
      return {
        phone: "Bitte bestätige den angeforderten Planversand per WhatsApp.",
      };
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
  for (const key of ["recurringTask", "failedAttempts"] as const) {
    if (keys.includes(key) && !answers[key]?.trim())
      errors[key] =
        "Bitte beantworte diese Frage. Falls du noch nichts versucht hast, kannst du das hier angeben.";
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
      "Bitte wähle eine tatsächlich umgesetzte Maßnahme oder Keine dieser Maßnahmen.",
    ],
    ["agencyTypes", "Bitte wähle eine Agenturart oder Keine."],
  ] as const) {
    if (keys.includes(key) && !answers[key]?.length) errors[key] = message;
  }
  if (
    (keys.includes("ownerTreatmentHours") || keys.includes("ownerWorkHours")) &&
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
  return errors;
}
