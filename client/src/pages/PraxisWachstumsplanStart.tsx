import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { SEO } from "@/components/SEO";
import { useGrowthQuizPageView } from "@/hooks/useGrowthQuizPageView";
import { SEO_CONFIG } from "@/lib/seo-config";
import {
  EMPTY_GROWTH_ANSWERS,
  GOAL_OPTIONS,
  TEAM_SIZE_OPTIONS,
  type GrowthAnswers,
  type GrowthSession,
  type GrowthStatus,
} from "@shared/wachstumsplan";
import {
  captureGrowthTracking,
  clearGrowthDraft,
  friendlyGrowthError,
  getGrowthStatus,
  growthRequest,
  growthNavigationUrl,
  isGrowthStatus,
  normalizeGrowthWebsite,
  readGrowthDraft,
  readGrowthSession,
  saveGrowthDraft,
  saveGrowthSession,
  startGrowthSession,
  usePrivateGrowthMeta,
  validateGrowthAnswers,
  validateGrowthContact,
} from "@/lib/wachstumsplan";
import {
  GrowthError,
  growthPrimary,
  growthSecondary,
} from "@/components/WachstumsplanLayout";

import {
  WachstumsplanQuizShell,
  QuizSocialProof,
  QuizFields,
  SimpleSelectionCards,
} from "@/components/WachstumsplanQuizShell";
import {
  getQuizViews,
  restoreQuizView,
  moveQuizView,
  isLastQuizView,
  quizViewForField,
  validateQuizView,
  prepareQuizAnswers,
  isQuizSingleSelectionView,
} from "@/lib/wachstumsplanQuiz";

// Quiz-only field dimensions; shared landing/result styles stay untouched.
const growthInput =
  "block min-h-12 w-full rounded-lg border border-white/20 bg-navy-deep px-3 py-2 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20";
const VIEW_KEY = "physiofreiheit:growth:quiz-view:v1";
function readViewId(): string | undefined {
  try {
    return sessionStorage.getItem(VIEW_KEY) || undefined;
  } catch {
    return undefined;
  }
}

import {
  createQuizNavigationGate,
  advanceQuizSelection,
  updateQuizMultipleSelection,
  QUIZ_NAVIGATION_COOLDOWN_MS,
} from "@/lib/wachstumsplanQuizNavigation";

type Key = keyof GrowthAnswers;
type Option = readonly [string, string];
const YES_NO: Option[] = [
  ["ja", "Ja"],
  ["nein", "Nein"],
  ["unklar", "Weiß ich nicht"],
];
const ACTIVITIES: Option[] = [
  [
    "Eine Stellenanzeige mit konkretem Wechselgrund veröffentlicht",
    "Stellenanzeige mit Wechselgrund",
  ],
  [
    "Bewerbungen mit Quelle und Ergebnis dokumentiert",
    "Bewerbungen mit Quelle erfasst",
  ],
  [
    "Ein Selbstzahler- oder Onlineangebot tatsächlich verkauft",
    "Selbstzahler-/Onlineangebot verkauft",
  ],
  [
    "Einen festen Empfehlungsablauf im Team eingeführt",
    "Empfehlungsablauf im Team",
  ],
  [
    "Website-Anfragen und ihre Herkunft gemessen",
    "Website-Anfragen mit Quelle gemessen",
  ],
  [
    "Eine wiederkehrende Inhaberaufgabe mit klarer Verantwortung abgegeben",
    "Inhaberaufgabe klar abgegeben",
  ],
  ["Keine dieser Maßnahmen", "Keine dieser Maßnahmen"],
];
const AGENCY_OPTIONS: Option[] = [
  ["SEO", "SEO"],
  ["GEO", "GEO (Sichtbarkeit in KI-Suchen)"],
  ["Website-Erstellung", "Website-Erstellung"],
  ["Website-Wartung", "Website-Wartung"],
  ["Social Media", "Social Media"],
  ["Suchmaschinenwerbung", "Suchmaschinenwerbung"],
  ["Werbeanzeigen", "Werbeanzeigen"],
  [
    "Mitarbeiter- und Therapeutengewinnung",
    "Mitarbeiter- und Therapeutengewinnung",
  ],
  ["Sonstige", "Sonstige Dienstleistungen"],
  ["Keine", "Keine"],
];
const initialContact = {
  name: "",
  email: "",
  phone: "",
  whatsappConsent: false,
  followupConsent: false,
};
function initialAnswers(): Partial<GrowthAnswers> {
  return {
    ...EMPTY_GROWTH_ANSWERS,
    teamSize: undefined,
    role: undefined,
    goal: undefined,
    sites: undefined,
    offers: [],
  };
}
const prepareAnswers = prepareQuizAnswers;

export default function PraxisWachstumsplanStart() {
  const [, navigate] = useLocation();
  const [saved] = useState(readGrowthDraft);
  const [answers, setAnswers] = useState<Partial<GrowthAnswers>>(
    () => saved?.answers || initialAnswers()
  );
  const [contact, setContact] = useState(() => ({
    ...(saved?.contact || initialContact),
    followupConsent: false,
  }));
  const [viewId, setViewId] = useState(
    () =>
      restoreQuizView(
        getQuizViews(saved?.answers || initialAnswers()),
        saved?.step || 0,
        saved ? readViewId() : undefined
      ).id
  );
  const visibleViews = getQuizViews(answers);
  const currentView = restoreQuizView(visibleViews, 0, viewId);
  useGrowthQuizPageView(currentView.id);
  const step = currentView.group;
  const singleSelection = isQuizSingleSelectionView(currentView);
  const lastView = isLastQuizView(visibleViews, currentView);
  function showView(id: string) {
    setViewId(id);
  }
  const [session, setSession] = useState<GrowthSession | null>(() =>
    saved ? readGrowthSession() : null
  );
  const [sessionWebsite, setSessionWebsite] = useState(
    () => saved?.sessionWebsite || ""
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState("");
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const startVersion = useRef(0);
  const startLock = useRef(false);
  const submitLock = useRef(false);
  const navigationGate = useRef(createQuizNavigationGate());
  const heading = useRef<HTMLHeadingElement>(null);
  const currentSession = useRef(session);
  currentSession.current = session;
  const currentAnswers = useRef(answers);
  currentAnswers.current = answers;
  const currentWebsite = useRef(answers.website);
  currentWebsite.current = answers.website;
  const [tracking] = useState(captureGrowthTracking);
  usePrivateGrowthMeta();

  useEffect(() => {
    saveGrowthDraft({ answers, contact, step, sessionWebsite });
    try {
      sessionStorage.setItem(VIEW_KEY, currentView.id);
    } catch {
      /* tab-only memory fallback */
    }
  }, [answers, contact, step, sessionWebsite, currentView.id]);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
    const timer = window.setTimeout(() => {
      navigationGate.current.release();
    }, QUIZ_NAVIGATION_COOLDOWN_MS);
    return () => window.clearTimeout(timer);
  }, [currentView.id]);
  useEffect(
    () => () => {
      startVersion.current++;
    },
    []
  );

  function update<K extends Key>(key: K, value: GrowthAnswers[K] | undefined) {
    const nextAnswers = { ...currentAnswers.current, [key]: value };
    currentAnswers.current = nextAnswers;
    setAnswers(nextAnswers);
    setErrors(previous => ({ ...previous, [key]: "" }));
    setApiError("");
    if (key === "website") {
      startVersion.current++;
      startLock.current = false;
      navigationGate.current.release();
      setStarting(false);
      setSession(null);
      currentSession.current = null;
      saveGrowthSession(null);
      setSessionWebsite("");
    }
  }
  function contactUpdate<K extends keyof typeof contact>(
    key: K,
    value: (typeof contact)[K]
  ) {
    setContact(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: "" }));
  }
  function field(label: string, key: Key, children: ReactNode) {
    if (!currentView.keys.includes(key)) return null;
    return (
      <div className="min-w-0" key={key}>
        <label
          className={
            currentView.keys.length === 1
              ? "sr-only"
              : "block text-sm font-semibold"
          }
          htmlFor={`growth-${key}`}
        >
          {currentView.keys.length === 1 && key !== "strategicHours"
            ? currentView.title
            : label}
        </label>
        {children}

        {errors[key] && (
          <p
            id={`growth-${key}-error`}
            role="alert"
            className="mt-2 text-xs text-amber-200"
          >
            {errors[key]}
          </p>
        )}
      </div>
    );
  }
  function input(
    key: Key,
    label: string,
    hint?: string,
    placeholder = "",
    required = false
  ) {
    return field(
      label,
      key,
      <input
        id={`growth-${key}`}
        name={key}
        value={String(answers[key] ?? "")}
        onChange={event => update(key, event.target.value as never)}
        maxLength={
          key === "website" ? 1000 : key === "practiceName" ? 200 : 600
        }
        required={required}
        placeholder={placeholder}
        className={growthInput}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `growth-${key}-error` : undefined}
        autoComplete={key === "practiceName" ? "organization" : "off"}
      />
    );
  }
  function text(key: Key, label: string, _hint?: string, max = 1600) {
    return field(
      label,
      key,
      <textarea
        id={`growth-${key}`}
        value={String(answers[key] ?? "")}
        onChange={event => update(key, event.target.value as never)}
        rows={key === "recurringTask" || key === "targetGoal" ? 4 : 3}
        required={["recurringTask", "failedAttempts", "targetGoal"].includes(
          key
        )}
        maxLength={max}
        className={`${growthInput} resize-y ${key === "recurringTask" || key === "targetGoal" ? "min-h-28 sm:min-h-36" : ""}`}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `growth-${key}-error` : undefined}
        placeholder={
          key === "failedAttempts"
            ? "Beschreibe kurz deine bisherigen Versuche oder schreibe, dass du noch nichts versucht hast."
            : key === "recurringTask"
              ? "Nenne 1 bis 3 Aufgaben aus deinem Praxisalltag."
              : key === "targetGoal"
                ? "Beschreibe dein wichtigstes konkretes Ziel für die nächsten 6 Monate."
                : "Optional"
        }
      />
    );
  }
  function number(
    key: Key,
    label: string,
    max = 10000000,
    min = 0,
    integer = false,
    required = false
  ) {
    return field(
      label,
      key,
      <input
        id={`growth-${key}`}
        name={key}
        type="number"
        inputMode="decimal"
        step={integer ? 1 : "any"}
        min={min}
        max={max}
        value={
          answers[key] === null || answers[key] === undefined
            ? ""
            : String(answers[key])
        }
        onChange={event =>
          update(
            key,
            (event.target.value === ""
              ? required
                ? undefined
                : null
              : Number(event.target.value)) as never
          )
        }
        required={required}
        placeholder={
          key === "strategicHours"
            ? "In Stunden, z. B. 2,5"
            : ["revenue", "profit"].includes(key)
              ? "Ungefähr in € – unbekannt: leer lassen"
              : required
                ? "Bitte eingeben"
                : "Unbekannt – leer lassen"
        }
        className={growthInput}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `growth-${key}-error` : undefined}
      />
    );
  }
  function choose<K extends Key>(key: K, value: GrowthAnswers[K]) {
    advanceQuizSelection({
      gate: navigationGate.current,
      answers: currentAnswers.current,
      contact,
      current: currentView,
      key,
      value,
      busy: startLock.current || starting || submitting || uncertain,
      onAnswers: nextAnswers => {
        currentAnswers.current = nextAnswers;
        setAnswers(nextAnswers);
        setApiError("");
      },
      onErrors: setErrors,
      onView: showView,
    });
  }
  function selection(
    key: Key,
    _label: string,
    options: readonly Option[],
    _required = false
  ) {
    if (!currentView.keys.includes(key)) return null;
    return (
      <SimpleSelectionCards
        key={currentView.id}
        name={key}
        label={currentView.title}
        options={options}
        value={
          answers[key] === undefined ? undefined : String(answers[key] ?? "")
        }
        onSelect={value => choose(key, value as never)}
        error={errors[key]}
      />
    );
  }
  function multiple(
    key: "offers" | "agencyTypes" | "activities" | "constraints",
    label: string,
    options: readonly (string | Option)[],
    exclusive?: string
  ) {
    if (!currentView.keys.includes(key)) return null;
    const selected = answers[key] || [];
    return (
      <fieldset
        id={`growth-${key}`}
        data-growth-quiz-multiple={key}
        className="grid grid-cols-2 gap-1.5"
      >
        <legend className="sr-only">{currentView.title}</legend>
        {options.map(option => {
          const [value, optionLabel] =
            typeof option === "string" ? [option, option] : option;
          return (
            <label
              key={value}
              className={`flex cursor-pointer min-h-11 min-w-0 items-center gap-2 rounded-lg border px-2 py-1 text-sm leading-4 sm:py-2 sm:leading-snug ${selected.includes(value as never) ? "border-gold/60 bg-gold/10" : "border-white/15 bg-navy-deep/40"}`}
            >
              <input
                type="checkbox"
                name={key}
                value={value}
                checked={selected.includes(value as never)}
                onChange={event => {
                  const next = updateQuizMultipleSelection(
                    currentAnswers.current[key] || [],
                    value,
                    event.target.checked,
                    exclusive
                  );
                  update(key, next as never);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-gold"
              />
              <span className="min-w-0 break-words">{optionLabel}</span>
            </label>
          );
        })}
        {errors[key] && (
          <p role="alert" className="col-span-2 text-xs text-amber-200">
            {errors[key]}
          </p>
        )}
      </fieldset>
    );
  }
  function localValidation(): boolean {
    const found = validateQuizView(answers, contact, visibleViews, currentView);
    setErrors(found);
    const firstKey = Object.keys(found)[0];
    if (
      firstKey &&
      !currentView.keys.includes(firstKey as Key) &&
      currentView.contactKey !== firstKey
    )
      showView(quizViewForField(visibleViews, firstKey).id);
    return !firstKey;
  }
  async function next() {
    if (
      navigationGate.current.locked ||
      startLock.current ||
      starting ||
      submitting ||
      uncertain ||
      !localValidation()
    )
      return;
    if (!navigationGate.current.enter()) return;
    setApiError("");
    if (currentView.keys.includes("website")) {
      const website = normalizeGrowthWebsite(answers.website || "")!;
      if (!session || sessionWebsite !== website) {
        const version = ++startVersion.current;
        const submittedWebsite = answers.website;
        startLock.current = true;
        setStarting(true);
        try {
          const nextSession = await startGrowthSession(website);
          if (
            version !== startVersion.current ||
            currentWebsite.current !== submittedWebsite
          )
            return;
          saveGrowthSession(nextSession);
          currentSession.current = nextSession;
          setSession(nextSession);
          setSessionWebsite(website);
          setAnswers(previous => ({ ...previous, website }));
        } catch (error) {
          if (version === startVersion.current)
            setApiError(friendlyGrowthError(error));
          navigationGate.current.release();
          return;
        } finally {
          if (version === startVersion.current) {
            startLock.current = false;
            setStarting(false);
          }
        }
      }
    }
    showView(moveQuizView(visibleViews, currentView, 1).id);
  }
  function back() {
    if (navigationGate.current.locked || starting || submitting || uncertain)
      return;
    if (!navigationGate.current.enter()) return;
    setErrors({});
    setApiError("");
    showView(moveQuizView(visibleViews, currentView, -1).id);
  }
  function confirmedSubmitted(nextStatus: GrowthStatus): boolean {
    return (
      nextStatus.id === currentSession.current?.id &&
      nextStatus.planStatus !== "draft"
    );
  }
  function complete() {
    clearGrowthDraft();
    try {
      sessionStorage.removeItem(VIEW_KEY);
    } catch {
      /* unavailable */
    }
    navigate(
      growthNavigationUrl("/danke-praxis-wachstumsplan", currentSession.current)
    );
  }
  async function checkUncertain() {
    if (!session || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      const nextStatus = await getGrowthStatus(session);
      if (confirmedSubmitted(nextStatus)) {
        complete();
        return;
      }
      setUncertain(false);
      setApiError(
        "Deine Abgabe ist noch nicht bestätigt. Du kannst die gespeicherten Angaben prüfen und erneut abgeben; derselbe Vorgang wird verwendet."
      );
    } catch (error) {
      setApiError(friendlyGrowthError(error));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }
  async function submit() {
    if (
      !lastView ||
      submitLock.current ||
      navigationGate.current.locked ||
      uncertain
    )
      return;
    const answerResult = validateGrowthAnswers(prepareAnswers(answers));
    const contactResult = validateGrowthContact(contact);
    if (!answerResult.success) {
      const firstKey = String(answerResult.error.issues[0]?.path[0]) as Key;
      showView(quizViewForField(visibleViews, firstKey).id);
      setErrors({ [firstKey]: "Bitte prüfe diese Angabe vor der Abgabe." });
      return;
    }
    if (!contactResult.contact) {
      setErrors(contactResult.errors);
      showView(
        quizViewForField(visibleViews, Object.keys(contactResult.errors)[0]).id
      );
      return;
    }
    if (
      !session ||
      sessionWebsite !== normalizeGrowthWebsite(answers.website || "")
    ) {
      setApiError(
        "Bitte bestätige deine aktuelle Website erneut. Deine Antworten bleiben erhalten."
      );
      showView(quizViewForField(visibleViews, "website").id);
      return;
    }
    const requestSession = session;
    submitLock.current = true;
    setSubmitting(true);
    setApiError("");
    setErrors({});
    try {
      // Only the contractual status for this exact session confirms atomic persistence.
      const submittedStatus = await growthRequest<unknown>(
        `/${encodeURIComponent(requestSession.id)}/submit`,
        requestSession,
        { answers: answerResult.data, contact: contactResult.contact, tracking }
      );
      if (
        !isGrowthStatus(submittedStatus, requestSession) ||
        !confirmedSubmitted(submittedStatus)
      )
        throw new Error("Unconfirmed submission");
      if (
        currentSession.current?.id === requestSession.id &&
        currentSession.current.accessToken === requestSession.accessToken
      )
        complete();
    } catch (error) {
      // An ambiguous response must be reconciled with the existing session, not blindly posted again.
      try {
        const nextStatus = await getGrowthStatus(requestSession);
        if (confirmedSubmitted(nextStatus)) {
          complete();
          return;
        }
        setUncertain(false);
      } catch {
        setUncertain(true);
      }
      setApiError(friendlyGrowthError(error));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }
  const inlineHint: Record<string, string> = {
    role: "Deine Praxisbasis steht. Jetzt geht es um dein wichtigstes Ziel.",
    activities: "Jetzt wird sichtbar, wo es im Alltag wirklich hakt.",
    revenue: "Mit diesen Zahlen können wir deine Hebel genauer einordnen.",
    agencySpend:
      "Zähle die monatlichen Honorare für Marketing, Mitarbeiter- und Therapeutengewinnung, Website, SEO, GEO, Social Media und sonstige Agenturleistungen zusammen. Reines Werbebudget bitte nicht dazurechnen.",
  };

  let screen: ReactNode;
  switch (step) {
    case 0:
      screen = (
        <>
          {selection(
            "teamSize",
            currentView.title,
            TEAM_SIZE_OPTIONS.map(
              (option, index) =>
                [
                  option,
                  [
                    "Alleine · One-Man-Show",
                    "1–4 · Kleine Praxis",
                    "5–8 · Mittelgroße Praxis",
                    "9–20 · Große Praxis",
                    "Über 20 · Sehr große Praxis / MVZ",
                  ][index],
                ] as const
            ),
            true
          )}
        </>
      );
      break;
    case 1:
      screen = (
        <>
          {input(
            "practiceName",
            "Name deiner Praxis *",
            undefined,
            "Zum Beispiel Physiotherapie am Park",
            true
          )}

          {input(
            "website",
            "Öffentliche Praxis-Website *",
            "Nach deiner Bestätigung prüfen wir öffentlich erreichbare Inhalte. Du kannst währenddessen weiter antworten.",
            "https://deine-praxis.de",
            true
          )}
        </>
      );
      break;
    case 2:
      screen = (
        <>
          {selection(
            "role",
            "Welche Rolle hast du in der Praxis? *",
            [
              ["inhaber", "Inhaber"],
              ["mitinhaber", "Mitinhaber"],
              ["geschaeftsfuehrung", "Geschäftsführung"],
              ["team", "Teammitglied"],
              ["sonstige", "Sonstige Rolle"],
            ],
            true
          )}

          {selection(
            "goal",
            "Was ist dein wichtigstes Ziel? *",
            GOAL_OPTIONS.map(value => [value, value] as const),
            true
          )}
        </>
      );
      break;
    case 3:
      screen = (
        <>
          {number(
            "therapistFte",
            "Angestellte Therapeuten in Vollzeitäquivalenten (FTE)",
            500
          )}
          {number(
            "openFte",
            "Offene / absehbar frei werdende Stellen in FTE",
            500
          )}
          {selection("demand", "Wie ist die aktuelle Patientennachfrage?", [
            ["niedrig", "Niedriger als unsere Kapazität"],
            ["passend", "Passend zu unserer Kapazität"],
            ["ueber-kapazitaet", "Über unserer Kapazität / Warteliste"],
            ["unklar", "Weiß ich nicht"],
          ])}
        </>
      );
      break;
    case 4:
      screen = (
        <>
          {selection(
            "rooms",
            "Hast du genügend Behandlungsräume, um zusätzliche Therapeuten beschäftigen zu können?",
            YES_NO
          )}
          {selection(
            "viableWorkplace",
            "Ist der Arbeitsplatz wirtschaftlich tragfähig kalkuliert?",
            YES_NO
          )}

          <QuizFields>
            {number(
              "applications",
              "Bewerbungen in den letzten 12 Monaten",
              500,
              0,
              true
            )}
            {number(
              "referralApplications",
              "Davon über Empfehlungen",
              500,
              0,
              true
            )}
            {number(
              "interviews",
              "Bewerbungsgespräche in den letzten 12 Monaten",
              500,
              0,
              true
            )}
            {number(
              "hires",
              "Zusagen / Einstellungen in den letzten 12 Monaten",
              500,
              0,
              true
            )}
          </QuizFields>
        </>
      );
      break;
    case 5:
      screen = (
        <>
          {multiple(
            "activities",
            "Aktuelle Maßnahmen *",
            ACTIVITIES,
            "Keine dieser Maßnahmen"
          )}
          {input(
            "strengths",
            "Welche konkrete Maßnahme hat deiner Praxis zuletzt nachweislich geholfen?",
            undefined,
            "Zum Beispiel: neue Therapeuten durch Empfehlungen gewonnen"
          )}
        </>
      );
      break;
    case 6:
      screen = (
        <>
          <QuizFields>
            {number(
              "ownerTreatmentHours",
              "Eigene Behandlungsstunden / Woche",
              168
            )}
            {number("ownerWorkHours", "Gesamte Arbeitsstunden / Woche", 168)}
          </QuizFields>
          {currentView.keys.includes("strategicHours") && (
            <p className="text-sm text-muted-foreground">
              Ohne Backoffice, Buchhaltung und Abrechnung.
            </p>
          )}
          {number(
            "strategicHours",
            "Strategische Arbeit pro Woche in Stunden",
            168
          )}
        </>
      );
      break;
    case 7:
      screen = (
        <>
          {number("revenue", "Monatlicher Praxisumsatz in €")}
          {number("gkvPercent", "GKV-Heilmittelumsatz: Anteil in %", 100)}
          {number(
            "profit",
            "Monatliches Betriebsergebnis in € (optional)",
            10000000,
            -1000000
          )}

          {selection("numbersQuality", "Wie verlässlich sind diese Zahlen?", [
            ["tatsaechlich", "Tatsächliche Zahlen"],
            ["geschaetzt", "Schätzungen"],
            ["schwankend", "Schwankend"],
            ["unbekannt", "Zahlen unbekannt"],
          ])}
        </>
      );
      break;
    case 8:
      screen = (
        <>
          {number("agencySpend", "Monatliche Agenturkosten insgesamt in €")}
          {multiple(
            "agencyTypes",
            "Welche Agenturen / Dienstleistungen bezahlst du? *",
            AGENCY_OPTIONS,
            "Keine"
          )}
        </>
      );
      break;
    case 9:
      screen = (
        <>
          {multiple(
            "offers",
            "Welche Zusatzangebote bestehen heute? *",
            [
              "Noch nichts",
              "Selbstzahlerleistungen vor Ort",
              "Praeventions-/Onlinekurse",
              "Online-/Hybridbetreuung",
              "Andere digitale Angebote",
            ],
            "Noch nichts"
          )}
        </>
      );
      break;
    case 11:
      screen = (
        <>
          {number(
            "bookings",
            "Daraus entstandene Buchungen im letzten Monat",
            500,
            0,
            true
          )}
        </>
      );
      break;
    case 12:
      screen = (
        <>
          {selection("selfBottleneck", currentView.title, [
            [
              "Zu wenig Patienten (fehlende Nachfrage)",
              "Zu wenig Patienten (fehlende Nachfrage)",
            ],
            [
              "Zu wenig Selbstzahlerumsatz (kassenabhängig)",
              "Zu wenig Selbstzahlerumsatz (kassenabhängig)",
            ],
            [
              "Zu wenig passende Mitarbeiter (Fachkräftemangel)",
              "Zu wenig passende Mitarbeiter (Fachkräftemangel)",
            ],
            [
              "Zu viel eigene Behandlung (Zeit-gegen-Geld-Falle)",
              "Zu viel eigene Behandlung (Zeit-gegen-Geld-Falle)",
            ],
            [
              "Keine Zeit für Praxisentwicklung (Tagesgeschäft)",
              "Keine Zeit für Praxisentwicklung (Tagesgeschäft)",
            ],
            [
              "Fehlende Abläufe und Zuständigkeiten (Struktur fehlt)",
              "Fehlende Abläufe und Zuständigkeiten (Struktur fehlt)",
            ],
            [
              "Keine Online-Umsätze (fehlendes Geschäftsmodell)",
              "Keine Online-Umsätze (fehlendes Geschäftsmodell)",
            ],
            [
              "Engpass noch unklar (ich brauche Orientierung)",
              "Engpass noch unklar (ich brauche Orientierung)",
            ],
          ])}
          {text("recurringTask", currentView.title, undefined, 600)}
        </>
      );
      break;
    case 13:
      screen = <>{text("failedAttempts", currentView.title)}</>;
      break;
    case 14:
      screen = (
        <>
          {text("targetGoal", currentView.title)}

          {selection("effort", currentView.title, [
            ["klein", "Mit kleinen, gut machbaren Schritten starten"],
            ["regelmaessig", "Regelmäßig Zeit einplanen und Aufgaben umsetzen"],
            ["konsequent", "Das Ziel priorisieren und konsequent dranbleiben"],
            ["unklar", "Erst den nötigen Einsatz gemeinsam einschätzen"],
          ])}
          {selection(
            "ownSystem",
            "Bist du offen für ein eigenes System mit klaren Abläufen?",
            YES_NO
          )}
          {text(
            "extraContext",
            "Was sollten wir sonst noch wissen?",
            "Optional. Ergänze hier auch ein qualitatives Ziel, einen Budgetrahmen oder regionale Besonderheiten. Bitte keine Patientendaten."
          )}
        </>
      );
      break;
    default:
      screen = (
        <>
          {(
            [
              ["name", "Dein vollständiger Name *", "text", "name"],
              ["email", "Deine E-Mail-Adresse *", "email", "email"],
              [
                "phone",
                "An welche WhatsApp-Nummer dürfen wir deinen individualisierten Wachstumsplan senden, sobald er fertig erstellt ist?",
                "tel",
                "tel",
              ],
            ] as const
          )
            .filter(([key]) => currentView.contactKey === key)
            .map(([key, label, type, autocomplete]) => (
              <div key={key}>
                <label htmlFor={`growth-contact-${key}`} className="sr-only">
                  {label}
                </label>
                <input
                  id={`growth-contact-${key}`}
                  type={type}
                  autoComplete={autocomplete}
                  required
                  maxLength={key === "email" ? 320 : key === "name" ? 200 : 40}
                  value={contact[key]}
                  onChange={event => contactUpdate(key, event.target.value)}
                  placeholder={key === "phone" ? "+49 …" : undefined}
                  className={growthInput}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={
                    errors[key] ? `growth-contact-${key}-error` : undefined
                  }
                />
                {errors[key] && (
                  <p
                    id={`growth-contact-${key}-error`}
                    role="alert"
                    className="mt-2 text-xs text-amber-200"
                  >
                    {errors[key]}
                  </p>
                )}
              </div>
            ))}
          {currentView.contactKey === "phone" && (
            <>
              <label className="flex min-h-11 items-start gap-3 rounded-lg border border-gold/25 bg-gold/5 p-2 text-xs leading-snug sm:p-3 sm:text-sm sm:leading-relaxed">
                <input
                  type="checkbox"
                  name="whatsappConsent"
                  required
                  aria-invalid={Boolean(errors.whatsappConsent)}
                  checked={contact.whatsappConsent}
                  onChange={event =>
                    contactUpdate("whatsappConsent", event.target.checked)
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-gold"
                />
                <span>
                  Ich möchte meinen angeforderten Wachstumsplan per WhatsApp
                  erhalten. Meine Nummer wird dafür verwendet. *
                </span>
              </label>
              {errors.whatsappConsent && (
                <p role="alert" className="col-span-2 text-xs text-amber-200">
                  {errors.whatsappConsent}
                </p>
              )}
            </>
          )}
          {(currentView.contactKey === "name" || lastView) && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Wir verwenden deine Angaben für Erstellung und angeforderten
              Planversand. Mehr dazu in der{" "}
              <a
                href="/datenschutz"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold underline underline-offset-2"
              >
                Datenschutzerklärung
              </a>
              . Du buchst hier keinen Termin.
            </p>
          )}
        </>
      );
  }
  return (
    <>
      <SEO
        {...(SEO_CONFIG.praxisWachstumsplanStart || {
          title: "Deinen Praxis-Wachstumsplan erstellen | PhysioFreiheit",
          description:
            "Beschreibe deine Praxis und erhalte deinen persönlichen Startplan.",
        })}
      />
      <WachstumsplanQuizShell>
        <form
          data-growth-quiz={currentView.id}
          data-growth-quiz-group={step}
          data-growth-quiz-auto-advance={singleSelection ? "true" : "false"}
          onSubmit={event => {
            event.preventDefault();
            if (lastView) {
              if (localValidation()) void submit();
            } else if (!singleSelection) void next();
          }}
          noValidate
          className="min-w-0"
        >
          <h1
            ref={heading}
            tabIndex={-1}
            className={`${currentView.id === "selfBottleneck" ? "mb-1 text-xl sm:mb-5 sm:text-[28px]" : currentView.id === "contact-phone" ? "mb-2 text-xl sm:mb-5 sm:text-[28px]" : "mb-2 text-[22px] sm:mb-5 sm:text-[28px]"} font-bold leading-tight outline-none`}
          >
            {currentView.id === "targetGoal" ? (
              <>
                <span className="block text-base font-normal leading-relaxed text-muted-foreground sm:text-lg">
                  Wenn du durch die Unterstützung von PhysioFreiheit ein
                  einziges Ziel in den nächsten 6 Monaten mit deiner Praxis
                  sicher erreichen könntest:
                </span>
                <span className="mt-2 block">Welches wäre das?</span>
                <span className="mt-1 block text-sm font-normal text-muted-foreground">
                  Gerne konkret.
                </span>
              </>
            ) : (
              currentView.title
            )}
          </h1>
          {inlineHint[currentView.id] && (
            <p
              data-growth-quiz-inline-hint
              className="mb-2 text-xs leading-relaxed text-muted-foreground"
            >
              {inlineHint[currentView.id]}
            </p>
          )}
          <fieldset
            disabled={starting || submitting || uncertain}
            className="min-w-0 space-y-3"
          >
            {screen}
          </fieldset>
          {submitting && (
            <div className="mt-3" role="status" aria-live="polite">
              <p className="mb-2 text-sm">
                Deine Angaben werden gespeichert und dein individueller
                Wachstumsplan wird vorbereitet.
              </p>
              <div
                role="progressbar"
                aria-label="Dein Wachstumsplan wird vorbereitet"
                className="h-2 overflow-hidden rounded-full bg-white/10"
              >
                <div className="h-full w-1/3 rounded-full bg-gold motion-safe:animate-pulse" />
              </div>
            </div>
          )}
          {apiError && (
            <div className="mt-3">
              <GrowthError>{apiError}</GrowthError>
            </div>
          )}
          {uncertain && lastView && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void checkUncertain()}
              className={`${growthSecondary} mt-4 w-full`}
            >
              Abgabe prüfen, ohne erneut zu senden
            </button>
          )}
          {(!singleSelection || currentView.id !== visibleViews[0].id) && (
            <div
              className={`${currentView.id === "selfBottleneck" ? "mt-1" : "mt-3"} flex items-center gap-2`}
            >
              {currentView.id !== visibleViews[0].id && (
                <button
                  type="button"
                  onClick={back}
                  disabled={starting || submitting || uncertain}
                  data-growth-quiz-back
                  aria-label="Zurück zur vorherigen Frage"
                  className={`inline-flex ${currentView.id === "selfBottleneck" ? "min-h-6 sm:min-h-12" : "min-h-12"} min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-gold disabled:opacity-50`}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Zurück</span>
                </button>
              )}
              {!singleSelection && (
                <button
                  data-growth-quiz-next
                  type="submit"
                  disabled={starting || submitting || uncertain}
                  className={`${growthPrimary} flex-1`}
                >
                  {starting || submitting ? (
                    <>
                      <Loader2
                        className="h-4 w-4 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                      {starting
                        ? "Website wird bestätigt …"
                        : "Abgabe wird bestätigt …"}
                    </>
                  ) : (
                    <>
                      {lastView
                        ? "Wachstumsplan erstellen"
                        : currentView.keys.includes("website")
                          ? "Website bestätigen"
                          : "Weiter"}
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              )}
            </div>
          )}
          <QuizSocialProof
            expert={["numbersQuality", "ownSystem", "contact-name"].includes(
              currentView.id
            )}
            viewIndex={visibleViews.findIndex(
              view => view.id === currentView.id
            )}
          />
        </form>
      </WachstumsplanQuizShell>
    </>
  );
}
