import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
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
  WachstumsplanLayout,
  growthInput,
  growthPrimary,
  growthSecondary,
} from "@/components/WachstumsplanLayout";

type Key = keyof GrowthAnswers;
type Option = readonly [string, string];
const YES_NO: Option[] = [
  ["ja", "Ja"],
  ["nein", "Nein"],
  ["unklar", "Weiß ich nicht"],
];
const TITLES = [
  "Wie viele Mitarbeiter sind in deiner Praxis beschäftigt?",
  "Welche Praxis führst du?",
  "Was soll sich für dich zuerst verbessern?",
  "Wie ist deine Praxis aufgestellt?",
  "Was braucht eure offene Stelle?",
  "Woran arbeitet ihr heute schon?",
  "Wie sieht deine eigene Arbeitswoche aus?",
  "Welche wirtschaftliche Ausgangslage trifft zu?",
  "Welche Unterstützung bezahlst du aktuell?",
  "Was bietet ihr zusätzlich an?",
  "Wie wirtschaftlich ist dein bestehendes Angebot?",
  "Wie werden passende Angebote empfohlen?",
  "Wo stockt es aus deiner Sicht?",
  "Was hat bisher nicht wie erhofft funktioniert?",
  "Was möchtest du erreichen – und was muss passen?",
  "Wohin dürfen wir deinen Plan senden?",
];
const STEP_KEYS: Key[][] = [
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
function prepareAnswers(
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

export default function PraxisWachstumsplanStart() {
  const [, navigate] = useLocation();
  const [saved] = useState(readGrowthDraft);
  const [answers, setAnswers] = useState<Partial<GrowthAnswers>>(
    () => saved?.answers || initialAnswers()
  );
  const [contact, setContact] = useState(
    () => saved?.contact || initialContact
  );
  const [step, setStep] = useState(() =>
    Math.max(0, Math.min(15, saved?.step || 0))
  );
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
  }, [answers, contact, step, sessionWebsite]);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);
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
  const hasOffer = Boolean(
    answers.offers?.length && !answers.offers.includes("Noch nichts")
  );
  const visibleSteps = TITLES.map((_, index) => index).filter(
    index =>
      !(index === 4 && !(Number(answers.openFte) > 0)) &&
      !([10, 11].includes(index) && !hasOffer)
  );
  const activePosition = visibleSteps.indexOf(step);

  function field(label: string, key: Key, children: ReactNode, hint?: string) {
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
          <p
            id={`growth-${key}-hint`}
            className="mt-2 text-xs leading-relaxed text-muted-foreground"
          >
            {hint}
          </p>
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
    const selected = answers[key] || [];
    return (
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{label}</legend>
        {options.map(value => (
          <label
            key={value}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm leading-relaxed ${selected.includes(value as never) ? "border-gold/60 bg-gold/10" : "border-white/15 bg-navy-deep/40"}`}
          >
            <input
              type="checkbox"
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
    const found: Record<string, string> = {};
    const result = validateGrowthAnswers(prepareAnswers(answers));
    if (!result.success)
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]) as Key;
        if (STEP_KEYS[step].includes(key))
          found[key] =
            issue.code === "custom"
              ? issue.message
              : "Bitte prüfe dieses Feld und wähle eine gültige Angabe.";
      }
    if (step === 1 && !normalizeGrowthWebsite(answers.website || ""))
      found.website =
        "Bitte gib eine öffentliche Praxis-Website an, zum Beispiel https://deine-praxis.de.";
    if (step === 5 && !answers.activities?.length)
      found.activities =
        "Bitte wähle eine aktuelle Maßnahme oder Bisher keine konkrete Maßnahme.";
    if (step === 8 && !answers.agencyTypes?.length)
      found.agencyTypes = "Bitte wähle eine Agenturart oder Keine.";
    if (step === 14 && !answers.constraints?.length)
      found.constraints =
        "Bitte wähle deine Grenze oder Keine besondere Grenze.";
    if (
      step === 6 &&
      answers.ownerTreatmentHours != null &&
      answers.ownerWorkHours != null &&
      answers.ownerTreatmentHours > answers.ownerWorkHours
    )
      found.ownerTreatmentHours =
        "Behandlungsstunden dürfen nicht über deiner gesamten Arbeitszeit liegen.";
    if (
      step === 8 &&
      answers.agencySpend != null &&
      answers.agencySpend > 0 &&
      answers.agencyTypes?.includes("Keine")
    )
      found.agencyTypes =
        "Bitte gib an, welche Agenturen du bezahlst, oder korrigiere deine Agenturkosten.";
    setErrors(found);
    return Object.keys(found).length === 0;
  }
  async function next() {
    if (startLock.current || starting || submitting || !localValidation())
      return;
    setApiError("");
    if (step === 1) {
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
          return;
        } finally {
          if (version === startVersion.current) {
            startLock.current = false;
            setStarting(false);
          }
        }
      }
    }
    setStep(visibleSteps[activePosition + 1] ?? 15);
  }
  function back() {
    setErrors({});
    setApiError("");
    setStep(visibleSteps[Math.max(0, activePosition - 1)] ?? 0);
  }
  function confirmedSubmitted(nextStatus: GrowthStatus): boolean {
    return (
      nextStatus.id === currentSession.current?.id &&
      nextStatus.planStatus !== "draft"
    );
  }
  function complete() {
    clearGrowthDraft();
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
    if (submitLock.current || uncertain) return;
    const answerResult = validateGrowthAnswers(prepareAnswers(answers));
    const contactResult = validateGrowthContact(contact);
    if (!answerResult.success) {
      const firstKey = String(answerResult.error.issues[0]?.path[0]) as Key;
      const firstStep = STEP_KEYS.findIndex(keys => keys.includes(firstKey));
      setStep(firstStep >= 0 ? firstStep : 0);
      setErrors({ [firstKey]: "Bitte prüfe diese Angabe vor der Abgabe." });
      return;
    }
    if (!contactResult.contact) {
      setErrors(contactResult.errors);
      return;
    }
    if (
      !session ||
      sessionWebsite !== normalizeGrowthWebsite(answers.website || "")
    ) {
      setApiError(
        "Bitte bestätige deine aktuelle Website erneut. Deine Antworten bleiben erhalten."
      );
      setStep(1);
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            Dein Plan beginnt mit deiner echten Ausgangslage. Wähle, was heute
            auf deine Praxis zutrifft. Du buchst damit keinen Termin.
          </p>
          <fieldset className="space-y-3">
            <legend className="sr-only">{TITLES[0]}</legend>
            {TEAM_SIZE_OPTIONS.map((option, index) => (
              <label
                key={option}
                className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-xl border px-4 py-4 text-sm font-medium transition sm:text-base ${answers.teamSize === option ? "border-gold bg-gold/10" : "border-white/15 bg-navy-deep/40 hover:border-gold/40"}`}
              >
                <input
                  type="radio"
                  name="teamSize"
                  value={option}
                  checked={answers.teamSize === option}
                  onChange={() => update("teamSize", option)}
                  className="h-4 w-4 shrink-0 accent-gold"
                />
                <span className="flex-1">{option}</span>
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
          <p className="text-xs leading-relaxed text-muted-foreground">
            Geschätzt 6–9 Minuten. Zahlen dürfen unbekannt sein. Bitte keine
            Patientennamen oder Gesundheitsdaten eingeben.
          </p>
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
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Globe2 className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            Die Website ergänzt deine Antworten. Rankings, KI-Sichtbarkeit und
            aktuelle Vollzeitäquivalente werden daraus nicht als gemessen
            behauptet.
          </p>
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            Kopfzahl ist nicht Vollzeit. Zwei angestellte Therapeuten mit je 20
            Stunden entsprechen bei 40 Stunden Vollzeit einem FTE. Dich als
            Inhaber hier nicht mitzählen.
          </p>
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
          <p className="text-sm text-muted-foreground">
            Eine offene Stelle allein beweist kein Recruitingproblem. Prüfen wir
            zuerst die Voraussetzungen.
          </p>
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
          <div className="grid gap-5 sm:grid-cols-3">
            {number("applications", "Passende Bewerbungen", 500, 0, true)}
            {number("interviews", "Gespräche", 500, 0, true)}
            {number("hires", "Zusagen / Einstellungen", 500, 0, true)}
          </div>
          <p className="text-xs text-muted-foreground">
            Alle drei Zahlen beziehen sich auf den letzten Monat. Leer bedeutet
            unbekannt, 0 bedeutet tatsächlich keine.
          </p>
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
          <div className="grid gap-5 sm:grid-cols-2">
            {number(
              "ownerTreatmentHours",
              "Eigene Behandlungsstunden / Woche",
              168
            )}
            {number("ownerWorkHours", "Gesamte Arbeitsstunden / Woche", 168)}
          </div>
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            Keine freie Zeit ist kein Ausschluss. Dein Plan kann mit einem
            kleinen geschützten Zeitblock oder einer klaren Delegationsaufgabe
            beginnen.
          </p>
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
          <p className="text-xs leading-relaxed text-muted-foreground">
            Betriebsergebnis vor persönlicher Einkommensteuer, nach
            betrieblichen Kosten. Eine Privatentnahme ist keine Gewinnzahl.
          </p>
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
          <p className="text-xs leading-relaxed text-muted-foreground">
            Wenn du nichts bezahlst, trage 0 ein. Leer bedeutet unbekannt. Die
            Kosten sind kein zugesagtes Einsparpotenzial.
          </p>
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
          <p className="text-xs text-muted-foreground">
            Gemeint sind vorhandene Angebote, nicht nur Ideen. Noch nichts ist
            eine völlig passende Antwort.
          </p>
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
          <div className="grid gap-5 sm:grid-cols-2">
            {number("price", "Verkaufspreis je Verkauf in €")}
            {number("additionalCosts", "Zusätzliche Kosten je Verkauf in €")}
            {number("sales", "Verkäufe im letzten Monat", 500, 0, true)}
            {number(
              "capacity",
              "Realistische Verkäufe / Betreuungskapazität pro Monat",
              500
            )}
          </div>
          {select(
            "valueBasis",
            "Sind Preis und zusätzliche Kosten netto oder brutto?",
            [
              ["netto", "Beide Werte netto"],
              ["brutto", "Beide Werte brutto"],
              ["unklar", "Unklar / nicht vergleichbar"],
            ]
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Zusätzliche Kosten können Lizenzen, Zahlungsabwicklung, Betreuung,
            Werbung und Provisionen enthalten. Bitte keine Netto- und
            Bruttowerte mischen.
          </p>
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            Es geht um bedarfsgerechte Empfehlungen, nicht um Verkaufsdruck.
            Unbekannte Werte bleiben leer.
          </p>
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
          <p className="text-xs text-muted-foreground">
            Deine Einschätzung ist ein Hinweis, nicht automatisch das Ergebnis
            der Analyse.
          </p>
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            So kann dein Plan frühere Versuche berücksichtigen, statt dieselbe
            Maßnahme ungeprüft erneut vorzuschlagen.
          </p>
        </>
      );
      break;
    case 14:
      screen = (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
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
          </div>
          <p className="text-xs text-muted-foreground">
            Das sind deine Ziele, keine Prognosen. Zielzahlen dürfen leer
            bleiben.
          </p>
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
          <p className="text-sm leading-relaxed text-muted-foreground">
            Fast geschafft. Nach bestätigter Abgabe wird dein persönlicher Plan
            erstellt. Du kannst ihn privat im Browser lesen und über die
            Druckfunktion sichern.
          </p>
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
          ).map(([key, label, type, autocomplete]) => (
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
          <label className="flex items-start gap-3 rounded-lg border border-gold/25 bg-gold/5 p-4 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={contact.whatsappConsent}
              onChange={event =>
                contactUpdate("whatsappConsent", event.target.checked)
              }
              className="mt-1 h-4 w-4 shrink-0 accent-gold"
            />
            <span>
              Ich möchte meinen angeforderten Praxis-Wachstumsplan über WhatsApp
              erhalten und stimme der Verwendung meiner Nummer ausschließlich
              für diesen Planversand zu. *
            </span>
          </label>
          {errors.whatsappConsent && (
            <p role="alert" className="text-xs text-amber-200">
              {errors.whatsappConsent}
            </p>
          )}
          <label className="flex items-start gap-3 rounded-lg border border-white/15 p-4 text-sm leading-relaxed">
            <input
              type="checkbox"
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
          <p className="text-xs leading-relaxed text-muted-foreground">
            Die WhatsApp-Erreichbarkeit lässt sich durch die Nummernprüfung
            nicht bestätigen. Die nächste Seite zeigt den tatsächlichen
            Versandstand. Ist automatischer Versand nicht verfügbar, kannst du
            deinen fertigen Plan dort lesen und einen angebotenen Chat selbst
            öffnen.
          </p>
          {decisionInvite && (
            <p className="rounded-lg border border-gold/25 bg-gold/5 p-4 text-sm leading-relaxed">
              Wenn du später die kostenlose Praxisanalyse möchtest, lade bitte{" "}
              {decisionInvite} freiwillig mit ein. Gemeinsam könnt ihr Umsetzung
              und Verantwortung klären.
            </p>
          )}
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
      <WachstumsplanLayout compact privatePage>
        <div className="container mx-auto max-w-3xl pb-14 pt-5">
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {step <= 2
                  ? "Deine Praxis"
                  : step < 12
                    ? "Deine Ausgangslage"
                    : step < 15
                      ? "Dein Ziel"
                      : "Dein Plan"}
              </span>
              <span>
                Schritt {Math.max(0, activePosition) + 1} von{" "}
                {visibleSteps.length}
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label="Fortschritt des Fragebogens"
              aria-valuemin={0}
              aria-valuemax={visibleSteps.length}
              aria-valuenow={Math.max(0, activePosition) + 1}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold to-gold-soft"
                style={{
                  width: `${((Math.max(0, activePosition) + 1) / visibleSteps.length) * 100}%`,
                }}
              />
            </div>
          </div>
          <form
            onSubmit={event => {
              event.preventDefault();
              if (step === 15) void submit();
              else void next();
            }}
            noValidate
            className="rounded-2xl border border-border bg-card/60 p-5 shadow-2xl shadow-black/15 sm:p-8"
          >
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[.18em] text-gold">
              Dein Praxis-Wachstumsplan
            </p>
            <h1
              ref={heading}
              tabIndex={-1}
              className="mb-7 text-2xl font-bold leading-snug outline-none sm:text-3xl"
            >
              {TITLES[step]}
            </h1>
            <fieldset disabled={submitting} className="min-w-0 space-y-6">
              {screen}
            </fieldset>
            {apiError && (
              <div className="mt-6">
                <GrowthError>{apiError}</GrowthError>
              </div>
            )}
            {uncertain && step === 15 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void checkUncertain()}
                className={`${growthSecondary} mt-4 w-full`}
              >
                Abgabe prüfen, ohne erneut zu senden
              </button>
            )}
            <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
              {step > 0 && (
                <button
                  type="button"
                  onClick={back}
                  disabled={starting || submitting || uncertain}
                  className={`${growthSecondary} sm:w-auto`}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Zurück
                </button>
              )}
              <button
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
                    {step === 15
                      ? "Meinen Praxis-Wachstumsplan erstellen"
                      : step === 1
                        ? "Website bestätigen & weiter"
                        : "Weiter"}
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </div>
          </form>
          {session && step >= 2 && (
            <aside
              className="mt-5 rounded-xl border border-border bg-navy/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground"
              role="status"
            >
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
            </aside>
          )}
          <p className="mt-5 flex items-center justify-center gap-2 text-center text-[11px] text-muted-foreground">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-gold"
              aria-hidden="true"
            />
            Deine Antworten bleiben bei Rücknavigation in diesem Tab erhalten.
          </p>
        </div>
      </WachstumsplanLayout>
    </>
  );
}
