/** Public question identifiers only. Never derive these from answers, contact data or URLs. */
export const GROWTH_QUIZ_QUESTION_IDS = [
  "teamSize", "website", "practiceName", "role", "goal", "therapistFte",
  "openFte", "demand", "rooms", "viableWorkplace", "applications",
  "referralApplications", "interviews", "hires", "activities", "strengths",
  "ownerTreatmentHours", "ownerWorkHours", "strategicHours", "revenue",
  "gkvPercent", "profit", "numbersQuality", "agencySpend", "agencyTypes",
  "offers", "bookings", "selfBottleneck", "recurringTask", "failedAttempts",
  "targetGoal", "effort", "ownSystem", "extraContext", "contact-name",
  "contact-email", "contact-phone",
] as const;

export type GrowthQuizQuestionId = (typeof GROWTH_QUIZ_QUESTION_IDS)[number];
export const GROWTH_QUIZ_PAGE_PREFIX = "praxis-wachstumsplan/start/" as const;
export type GrowthQuizPage = `${typeof GROWTH_QUIZ_PAGE_PREFIX}${GrowthQuizQuestionId}`;
export const GROWTH_QUIZ_LIVE_HOST = "go.physiofreiheit.de";
export const GROWTH_QUIZ_VISITOR_PATTERN = /^gq_[0-9a-f]{32}$/;

const questionIds: ReadonlySet<string> = new Set(GROWTH_QUIZ_QUESTION_IDS);

export function isGrowthQuizQuestionId(value: unknown): value is GrowthQuizQuestionId {
  return typeof value === "string" && questionIds.has(value);
}

export function growthQuizPage(value: unknown): GrowthQuizPage | null {
  return isGrowthQuizQuestionId(value) ? `${GROWTH_QUIZ_PAGE_PREFIX}${value}` : null;
}

export function growthQuizPath(value: unknown): `/${GrowthQuizPage}` | null {
  const page = growthQuizPage(value);
  return page ? `/${page}` : null;
}

export function isGrowthQuizPage(value: unknown): value is GrowthQuizPage {
  return typeof value === "string" && value.startsWith(GROWTH_QUIZ_PAGE_PREFIX)
    && isGrowthQuizQuestionId(value.slice(GROWTH_QUIZ_PAGE_PREFIX.length));
}

export function isGrowthQuizTrackingHost(hostname: unknown): boolean {
  return hostname === GROWTH_QUIZ_LIVE_HOST;
}

/** The existing page_views.page column is varchar(32); this exact alias avoids a migration/truncation. */
export function growthQuizStoragePage(id: GrowthQuizQuestionId): `gq/${GrowthQuizQuestionId}` {
  return `gq/${id}`;
}

export const GROWTH_QUIZ_PAGES: readonly GrowthQuizPage[] =
  GROWTH_QUIZ_QUESTION_IDS.map(id => `${GROWTH_QUIZ_PAGE_PREFIX}${id}` as const);
