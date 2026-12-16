import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Check, Globe2, Loader2 } from "lucide-react";
import { SEO } from "@/components/SEO";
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
  useGrowthStatus,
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
  QuizDetails,
} from "@/components/WachstumsplanQuizShell";
import {
  getQuizViews,
  restoreQuizView,
  moveQuizView,
  isLastQuizView,
  quizViewForField,
  validateQuizView,
  prepareQuizAnswers,
} from "@/lib/wachstumsplanQuiz";

// Quiz-only field dimensions; shared landing/result styles stay untouched.
const growthInput =
  "mt-1 block min-h-12 w-full rounded-lg border border-white/20 bg-navy-deep px-3 py-2 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20";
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
  QUIZ_NAVIGATION_COOLDOWN_MS,
} from "@/lib/wachstumsplanQuizNavigation";

type Key = keyof GrowthAnswers;
type Option = readonly [string, string];
const YES_NO: Option[] = [
  ["ja", "Ja"],
  ["nein", "Nein"],
  ["unklar", "Weiß ich nicht"],
];
const ACTIVITIES = [
  "Neue Mitarbeiter / Recruiting",
  "Selbstzahler- oder Onlineangebote",
  "Website / Sichtbarkeit",
  "Prozesse / Delegation",
  "Mehr eigene Arbeit",
  "Sonstiges",
  "Bisher keine konkrete Maßnahme",
];
const CONSTRAINTS = [
  "Keine zusätzliche Abend-/Wochenendarbeit",
  "Keine weiteren eigenen Behandlungsstunden",
  "Keine dauerhafte Agenturabhängigkeit",
  "Keine aggressiven Verkaufsgespräche",
  "Begrenztes Budget",
  "Sonstiges",
  "Keine besondere Grenze",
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
  const [contact, setContact] = useState(
    () => saved?.contact || initialContact
  );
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
  const step = currentView.group;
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
  const currentWebsite = useRef(answers.website);
  currentWebsite.current = answers.website;
  const [tracking] = useState(captureGrowthTracking);
  const { status, error: statusError, refresh } = useGrowthStatus(session);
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
    setAnswers(previous => ({ ...previous, [key]: value }));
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
  function field(label: string, key: Key, children: ReactNode, hint?: string) {
    if (!currentView.keys.includes(key)) return null;
    return (
      <div className="space-y-1" key={key}>
        <label
          className="block text-sm font-semibold"
          htmlFor={`growth-${key}`}
        >
          {label}
        </label>
        {children}
        {hint && (
          <QuizDetails title="Mehr zur Angabe">
            <p id={`growth-${key}-hint`}>{hint}</p>
          </QuizDetails>
        )}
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
          key === "website"
            ? 1000
            : ["practiceName", "location"].includes(key)
              ? 200
              : 600
        }
        required={required}
        placeholder={placeholder}
        className={growthInput}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={[
          hint && `growth-${key}-hint`,
          errors[key] && `growth-${key}-error`,
        ]
          .filter(Boolean)
          .join(" ")}
        autoComplete={
          key === "practiceName"
            ? "organization"
            : key === "location"
              ? "address-level2"
              : "off"
        }
      />,
      hint
    );
  }
  function text(key: Key, label: string, hint?: string, max = 1600) {
    return field(
      label,
      key,
      <textarea
        id={`growth-${key}`}
        value={String(answers[key] ?? "")}
        onChange={event => update(key, event.target.value as never)}
        rows={3}
        maxLength={max}
        className={`${growthInput} resize-y`}
        aria-invalid={Boolean(errors[key])}
        placeholder="Optional"
      />,
      hint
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
        placeholder={required ? "Bitte eingeben" : "Unbekannt – leer lassen"}
        className={growthInput}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `growth-${key}-error` : undefined}
      />
    );
  }
  function select(
    key: Key,
    label: string,
    options: readonly Option[],
    required = false
  ) {
    return field(
      label,
      key,
      <select
        id={`growth-${key}`}
        value={String(answers[key] ?? "")}
        onChange={event =>
          update(
            key,
            (event.target.value || (required ? undefined : "")) as never
          )
        }
        required={required}
        className={growthInput}
        aria-invalid={Boolean(errors[key])}
      >
        {required && <option value="">Bitte auswählen</option>}
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    );
  }
  function multiple(
    key: "offers" | "agencyTypes" | "activities" | "constraints",
    label: string,
    options: readonly string[],
    exclusive?: string
  ) {
    if (!currentView.keys.includes(key)) return null;
    const selected = answers[key] || [];
    const displayed =
      currentView.optionOffset === undefined
        ? options
        : options.slice(
            currentView.optionOffset,
            currentView.optionOffset + (currentView.optionLimit || 3)
          );
    return (
      <fieldset id={`growth-${key}`} className="space-y-2">
        <legend className="sr-only">{label}</legend>
        {displayed.map(value => (
          <label
            key={value}
            className={`flex cursor-pointer min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm leading-snug ${selected.includes(value as never) ? "border-gold/60 bg-gold/10" : "border-white/15 bg-navy-deep/40"}`}
          >
            <input
              type="checkbox"
              name={key}
              value={value}
              checked={selected.includes(value as never)}
              onChange={event => {
                const next = event.target.checked
                  ? value === exclusive
                    ? [value]
                    : [...selected.filter(item => item !== exclusive), value]
                  : selected.filter(item => item !== value);
                update(key, next as never);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-gold"
            />
            <span>{value}</span>
          </label>
        ))}
        {errors[key] && (
          <p role="alert" className="text-xs text-amber-200">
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
  const decisionInvite =
    answers.coDecisionMakers?.trim() ||
    (answers.role && !["inhaber", "geschaeftsfuehrung"].includes(answers.role)
      ? "die Praxisinhaber oder Geschäftsführung"
      : "");

  let screen: ReactNode;
  switch (step) {
    case 0:
      screen = (
        <>
          <fieldset id="growth-teamSize" className="space-y-1">
            <legend className="sr-only">{currentView.title}</legend>
            {TEAM_SIZE_OPTIONS.map((option, index) => (
              <label
                key={option}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition sm:text-base ${answers.teamSize === option ? "border-gold bg-gold/10" : "border-white/15 bg-navy-deep/40 hover:border-gold/40"}`}
              >
                <input
                  type="radio"
                  name="teamSize"
                  value={option}
                  checked={answers.teamSize === option}
                  onChange={() => update("teamSize", option)}
                  className="h-4 w-4 shrink-0 accent-gold"
                />
                <span className="flex-1">
                  {
                    [
                      "Alleine · One-Man-Show",
                      "1–4 · Kleine Praxis",
                      "5–8 · Mittelgroße Praxis",
                      "9–20 · Große Praxis",
                      "Über 20 · Sehr große Praxis / MVZ",
                    ][index]
                  }
                </span>
                {answers.teamSize === option && (
                  <Check
                    className="h-5 w-5 shrink-0 text-gold"
                    aria-hidden="true"
                  />
                )}
              </label>
            ))}
          </fieldset>
          {errors.teamSize && (
            <p role="alert" className="text-sm text-amber-200">
              Bitte wähle ausdrücklich eine Teamgröße.
            </p>
          )}
          <QuizDetails title="Hinweise zu deinen Angaben">
            <p>
              Dein Plan beginnt mit deiner echten Ausgangslage. Wähle, was heute
              auf deine Praxis zutrifft. Du buchst damit keinen Termin.
            </p>
            <p>
              Zahlen dürfen unbekannt sein. Bitte keine Patientennamen oder
              Gesundheitsdaten eingeben.
            </p>
          </QuizDetails>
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
            "location",
            "Ort / Praxisregion *",
            undefined,
            "Zum Beispiel Nürnberg und Umgebung",
            true
          )}
          {input(
            "website",
            "Öffentliche Praxis-Website *",
            "Nach deiner Bestätigung prüfen wir öffentlich erreichbare Inhalte. Du kannst währenddessen weiter antworten.",
            "https://deine-praxis.de",
            true
          )}
          {currentView.keys.includes("website") && (
            <QuizDetails>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <Globe2
                  className="h-4 w-4 shrink-0 text-gold"
                  aria-hidden="true"
                />
                Die Website ergänzt deine Antworten. Rankings, KI-Sichtbarkeit
                und aktuelle Vollzeitäquivalente werden daraus nicht als
                gemessen behauptet.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 2:
      screen = (
        <>
          {select(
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
          {input(
            "coDecisionMakers",
            "Wer muss wichtige Entscheidungen mittragen?",
            "Rollen reichen, zum Beispiel Mitinhaberin oder Geschäftsführung. Optional.",
            "Mitinhaber / Praxisleitung …"
          )}
          {select(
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
          {(currentView.keys.includes("therapistFte") ||
            currentView.keys.includes("openFte")) && (
            <QuizDetails>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Kopfzahl ist nicht Vollzeit. Zwei angestellte Therapeuten mit je
                20 Stunden entsprechen bei 40 Stunden Vollzeit einem FTE. Dich
                als Inhaber hier nicht mitzählen.
              </p>
            </QuizDetails>
          )}
          {number(
            "sites",
            "Wie viele Standorte hat deine Praxis? *",
            100,
            1,
            true,
            true
          )}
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
          {select("demand", "Wie ist die aktuelle Patientennachfrage?", [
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
          {currentView.keys.includes("rooms") && (
            <QuizDetails>
              <p className="text-sm text-muted-foreground">
                Eine offene Stelle allein beweist kein Recruitingproblem. Prüfen
                wir zuerst die Voraussetzungen.
              </p>
            </QuizDetails>
          )}
          {select("rooms", "Sind passende Räume vorhanden?", YES_NO)}
          {select(
            "viableWorkplace",
            "Ist der Arbeitsplatz wirtschaftlich tragfähig kalkuliert?",
            YES_NO
          )}
          {select(
            "onboardingOwner",
            "Gibt es eine verantwortliche Person für die Einarbeitung?",
            YES_NO
          )}
          <QuizFields>
            {number("applications", "Passende Bewerbungen", 500, 0, true)}
            {number("interviews", "Gespräche", 500, 0, true)}
            {number("hires", "Zusagen / Einstellungen", 500, 0, true)}
          </QuizFields>
          {(currentView.keys.includes("applications") ||
            currentView.keys.includes("interviews") ||
            currentView.keys.includes("hires")) && (
            <QuizDetails>
              <p className="text-xs text-muted-foreground">
                Alle drei Zahlen beziehen sich auf den letzten Monat. Leer
                bedeutet unbekannt, 0 bedeutet tatsächlich keine.
              </p>
            </QuizDetails>
          )}
          {select(
            "responseTime",
            "Wie schnell antwortet ihr gewöhnlich auf Bewerbungen?",
            [
              ["unter-24h", "Unter 24 Stunden"],
              ["1-3-tage", "1–3 Tage"],
              ["mehr-3-tage", "Mehr als 3 Tage"],
              ["unklar", "Weiß ich nicht"],
            ]
          )}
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
            "Bisher keine konkrete Maßnahme"
          )}
          {input(
            "strengths",
            "Was läuft bereits gut?",
            "Optional. Zum Beispiel ein stabiles Team oder selbstständige Rezeption."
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
          {select(
            "developmentTime",
            "Realistisch reservierbare Entwicklungszeit / Woche",
            [
              ["keine", "Aktuell keine"],
              ["unter-1", "Unter 1 Stunde"],
              ["1-2", "1–2 Stunden"],
              ["3-4", "3–4 Stunden"],
              ["mehr-4", "Mehr als 4 Stunden"],
              ["unklar", "Weiß ich noch nicht"],
            ]
          )}
          {currentView.keys.includes("developmentTime") && (
            <QuizDetails>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Keine freie Zeit ist kein Ausschluss. Dein Plan kann mit einem
                kleinen geschützten Zeitblock oder einer klaren
                Delegationsaufgabe beginnen.
              </p>
            </QuizDetails>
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
          {currentView.keys.includes("profit") && (
            <QuizDetails>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Betriebsergebnis vor persönlicher Einkommensteuer, nach
                betrieblichen Kosten. Eine Privatentnahme ist keine Gewinnzahl.
              </p>
            </QuizDetails>
          )}
          {select("numbersQuality", "Wie verlässlich sind diese Zahlen?", [
            ["tatsaechlich", "Tatsächliche Zahlen"],
            ["geschaetzt", "Schätzungen"],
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
            ["Marketing", "Website", "Recruiting", "SEO", "Sonstige", "Keine"],
            "Keine"
          )}
          {currentView.keys.includes("agencySpend") && (
            <QuizDetails>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Wenn du nichts bezahlst, trage 0 ein. Leer bedeutet unbekannt.
                Die Kosten sind kein zugesagtes Einsparpotenzial.
              </p>
            </QuizDetails>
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
          {currentView.keys.includes("offers") && (
            <QuizDetails>
              <p className="text-xs text-muted-foreground">
                Gemeint sind vorhandene Angebote, nicht nur Ideen. Noch nichts
                ist eine völlig passende Antwort.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 10:
      screen = (
        <>
          {input(
            "offerName",
            "Welches Angebot betrachten wir konkret?",
            "Wähle für die Zahlen ein Angebot aus. Optional."
          )}
          <QuizFields>
            {number("price", "Verkaufspreis je Verkauf in €")}
            {number("additionalCosts", "Zusätzliche Kosten je Verkauf in €")}
            {number("sales", "Verkäufe im letzten Monat", 500, 0, true)}
            {number(
              "capacity",
              "Realistische Verkäufe / Betreuungskapazität pro Monat",
              500
            )}
          </QuizFields>
          {select(
            "valueBasis",
            "Sind Preis und zusätzliche Kosten netto oder brutto?",
            [
              ["netto", "Beide Werte netto"],
              ["brutto", "Beide Werte brutto"],
              ["unklar", "Unklar / nicht vergleichbar"],
            ]
          )}
          {(currentView.keys.includes("additionalCosts") ||
            currentView.keys.includes("valueBasis")) && (
            <QuizDetails>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Zusätzliche Kosten können Lizenzen, Zahlungsabwicklung,
                Betreuung, Werbung und Provisionen enthalten. Bitte keine Netto-
                und Bruttowerte mischen.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 11:
      screen = (
        <>
          {select(
            "recommendationProcess",
            "Gibt es einen schriftlichen Ablauf für passende Empfehlungen?",
            YES_NO
          )}
          {number(
            "recommendations",
            "Dokumentierte Empfehlungen im letzten Monat",
            500,
            0,
            true
          )}
          {number(
            "bookings",
            "Daraus entstandene Buchungen im letzten Monat",
            500,
            0,
            true
          )}
          {(currentView.keys.includes("recommendations") ||
            currentView.keys.includes("bookings") ||
            currentView.keys.includes("recommendationProcess")) && (
            <QuizDetails>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Es geht um bedarfsgerechte Empfehlungen, nicht um Verkaufsdruck.
                Unbekannte Werte bleiben leer.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 12:
      screen = (
        <>
          {select("selfBottleneck", "Deine eigene Einschätzung (optional)", [
            ["", "Noch unklar"],
            ["Kaum passende Bewerbungen", "Kaum passende Bewerbungen"],
            [
              "Bewerber springen im Prozess ab",
              "Bewerber springen im Prozess ab",
            ],
            [
              "Passende Zusatzangebote fehlen",
              "Passende Zusatzangebote fehlen",
            ],
            [
              "Angebote werden zu selten empfohlen oder gebucht",
              "Angebote werden zu selten empfohlen / gebucht",
            ],
            [
              "Die Praxis wartet bei zu vielen Aufgaben auf mich",
              "Die Praxis wartet bei zu vielen Aufgaben auf mich",
            ],
            ["Sonstiges", "Sonstiges"],
          ])}
          {input(
            "recurringTask",
            "Welche wiederkehrende Aufgabe bleibt an dir hängen?",
            "Optional. Zum Beispiel Dienstplanung, Rückfragen oder Angebotsgespräche."
          )}
          {input(
            "delegatedOwner",
            "Wer ist dafür außer dir verantwortlich?",
            "Optional. Rolle reicht. Leer bedeutet: keine weitere Person benannt."
          )}
          {currentView.keys.includes("selfBottleneck") && (
            <QuizDetails>
              <p className="text-xs text-muted-foreground">
                Deine Einschätzung ist ein Hinweis, nicht automatisch das
                Ergebnis der Analyse.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 13:
      screen = (
        <>
          {text(
            "failedAttempts",
            "Was hast du ausprobiert, das nicht wie erhofft funktioniert hat?",
            "Optional. Zum Beispiel Anzeigen über eine Agentur, kaum passende Bewerbungen oder ein Kurs ohne Empfehlungsablauf. Bitte keine Patientendaten."
          )}
          {currentView.keys.includes("failedAttempts") && (
            <QuizDetails>
              <p className="text-sm leading-relaxed text-muted-foreground">
                So kann dein Plan frühere Versuche berücksichtigen, statt
                dieselbe Maßnahme ungeprüft erneut vorzuschlagen.
              </p>
            </QuizDetails>
          )}
        </>
      );
      break;
    case 14:
      screen = (
        <>
          <QuizFields>
            {number(
              "targetTreatmentHours",
              "Gewünschte eigene Behandlungsstunden / Woche",
              168
            )}
            {number(
              "targetExtraProfit",
              "Gewünschter zusätzlicher Gewinn / Monat in €"
            )}
            {number("targetNewFte", "Gewünschte neue Therapeuten in FTE", 500)}
            {input(
              "targetPeriod",
              "Bis wann / in welchem Zeitraum?",
              undefined,
              "Zum Beispiel in sechs Monaten"
            )}
          </QuizFields>
          {(currentView.keys.includes("targetTreatmentHours") ||
            currentView.keys.includes("targetExtraProfit") ||
            currentView.keys.includes("targetNewFte") ||
            currentView.keys.includes("targetPeriod")) && (
            <QuizDetails>
              <p className="text-xs text-muted-foreground">
                Das sind deine Ziele, keine Prognosen. Zielzahlen dürfen leer
                bleiben.
              </p>
            </QuizDetails>
          )}
          {multiple(
            "constraints",
            "Was muss bei der Umsetzung berücksichtigt werden? *",
            CONSTRAINTS,
            "Keine besondere Grenze"
          )}
          {select(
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
          {currentView.contactKey === "name" && (
            <QuizDetails title="Was nach deiner Abgabe passiert">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Fast geschafft. Nach bestätigter Abgabe wird dein persönlicher
                Plan erstellt. Du kannst ihn privat im Browser lesen und über
                die Druckfunktion sichern.
              </p>
            </QuizDetails>
          )}
          {(
            [
              ["name", "Dein vollständiger Name *", "text", "name"],
              ["email", "Deine E-Mail-Adresse *", "email", "email"],
              [
                "phone",
                "An welche WhatsApp-Nummer können wir den Plan senden? *",
                "tel",
                "tel",
              ],
            ] as const
          )
            .filter(([key]) => currentView.contactKey === key)
            .map(([key, label, type, autocomplete]) => (
              <div key={key}>
                <label
                  htmlFor={`growth-contact-${key}`}
                  className="text-sm font-semibold"
                >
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
          {currentView.contactKey === "whatsappConsent" && (
            <>
              <label className="flex min-h-11 items-start gap-3 rounded-lg border border-gold/25 bg-gold/5 p-3 text-sm leading-relaxed">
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
                  Ich möchte meinen angeforderten Praxis-Wachstumsplan über
                  WhatsApp erhalten und stimme der Verwendung meiner Nummer
                  ausschließlich für diesen Planversand zu. *
                </span>
              </label>
              {errors.whatsappConsent && (
                <p role="alert" className="text-xs text-amber-200">
                  {errors.whatsappConsent}
                </p>
              )}
            </>
          )}
          {currentView.contactKey === "followupConsent" && (
            <label className="flex min-h-11 items-start gap-3 rounded-lg border border-white/15 p-3 text-sm leading-relaxed">
              <input
                type="checkbox"
                name="followupConsent"
                checked={contact.followupConsent}
                onChange={event =>
                  contactUpdate("followupConsent", event.target.checked)
                }
                className="mt-1 h-4 w-4 shrink-0 accent-gold"
              />
              <span>
                Optional: PhysioFreiheit darf mich zur Besprechung meines Plans
                und einer möglichen Zusammenarbeit kontaktieren. Nicht
                erforderlich für meinen Plan.
              </span>
            </label>
          )}
          {(currentView.contactKey === "phone" ||
            currentView.contactKey === "whatsappConsent") && (
            <QuizDetails title="Nummernprüfung und Versand">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Die WhatsApp-Erreichbarkeit lässt sich durch die Nummernprüfung
                nicht bestätigen. Die nächste Seite zeigt den tatsächlichen
                Versandstand. Ist automatischer Versand nicht verfügbar, kannst
                du deinen fertigen Plan dort lesen und einen angebotenen Chat
                selbst öffnen.
              </p>
            </QuizDetails>
          )}
          {currentView.contactKey === "followupConsent" && decisionInvite && (
            <QuizDetails title="Mitentscheider freiwillig einladen">
              <p className="text-sm leading-relaxed">
                Wenn du später die kostenlose Praxisanalyse möchtest, lade bitte{" "}
                {decisionInvite} freiwillig mit ein. Gemeinsam könnt ihr
                Umsetzung und Verantwortung klären.
              </p>
            </QuizDetails>
          )}
          {(currentView.contactKey === "name" || lastView) && (
            <QuizDetails title="Verwendung deiner Angaben">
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
            </QuizDetails>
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
          onSubmit={event => {
            event.preventDefault();
            if (lastView) void submit();
            else void next();
          }}
          noValidate
          className="min-w-0"
        >
          <h1
            ref={heading}
            tabIndex={-1}
            className="mb-2 text-[22px] font-bold leading-tight outline-none sm:mb-5 sm:text-[28px]"
          >
            {currentView.title}
          </h1>
          <fieldset
            disabled={starting || submitting || uncertain}
            className="min-w-0 space-y-3"
          >
            {screen}
          </fieldset>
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
          <div className="mt-3 flex items-center gap-2">
            {currentView.id !== visibleViews[0].id && (
              <button
                type="button"
                onClick={back}
                disabled={starting || submitting || uncertain}
                data-growth-quiz-back
                aria-label="Zurück zur vorherigen Frage"
                className="inline-flex min-h-12 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-gold disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Zurück</span>
              </button>
            )}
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
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
          <QuizSocialProof />
        </form>
        {session && !currentView.keys.includes("website") && (
          <details className="mt-2 text-xs leading-relaxed text-muted-foreground">
            <summary className="cursor-pointer py-1 text-center">
              Websiteprüfung:{" "}
              {status?.crawlStatus === "ready"
                ? "ausgewertet"
                : status?.crawlStatus === "failed"
                  ? "unvollständig"
                  : "im Hintergrund"}
            </summary>
            <p role="status">
              {status?.crawlStatus === "ready"
                ? "Öffentliche Website-Inhalte wurden ausgewertet. Deinen fertigen Plan erstellen wir nach deiner Abgabe."
                : status?.crawlStatus === "failed"
                  ? "Die Website konnte nicht vollständig ausgewertet werden. Du kannst weiter antworten; fehlende Hinweise werden nicht erfunden."
                  : "Deine öffentliche Website wird im Hintergrund geprüft. Du kannst den Fragebogen weiter ausfüllen."}
              {statusError && (
                <span className="mt-2 block">
                  Der aktuelle Prüfstand ist gerade nicht erreichbar. Deine
                  Antworten bleiben erhalten.{" "}
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    className="text-gold underline"
                  >
                    Stand erneut prüfen
                  </button>
                </span>
              )}
            </p>
          </details>
        )}
      </WachstumsplanQuizShell>
    </>
  );
}
