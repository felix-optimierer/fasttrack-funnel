import type {
  GrowthAnswers,
  GrowthPlan,
  WebsiteAnalysis,
} from "../../shared/wachstumsplan";
import { KNOWLEDGE_VERSION, OFFER_NAMES } from "./knowledge";

type Lever = GrowthPlan["levers"][number];
type Path = {
  id: string;
  title: string;
  reason: string;
  secondReason: string;
  levers: [Lever, Lever, Lever];
  offer: "online" | "team" | "exchange";
  defer: string[];
};

const text = (value: string, limit = 260) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
const known = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);
const number = (value: number) =>
  value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const amount = (value: number) => `${number(value)} €`;
const countText = (value: number | null | undefined) =>
  known(value) ? number(value) : "unbekannt";
const annualRecruiting = (a: GrowthAnswers) =>
  a.recruitingPeriod === "12-months";
const recruitingPeriodText = (a: GrowthAnswers) =>
  annualRecruiting(a) ? "in den letzten 12 Monaten" : "im letzten Monat";
const onboardingPending = (a: GrowthAnswers) =>
  annualRecruiting(a) &&
  a.onboardingOwner !== "ja" &&
  a.onboardingOwner !== "nein";
const onboardingPlanningReady = (a: GrowthAnswers) =>
  a.onboardingOwner === "ja" || onboardingPending(a);
const onboardingTask =
  "Lege zuerst eine verantwortliche Person, Vertretung und tatsächlich verfügbare Einarbeitungszeit fest. Diese Verantwortung ist noch nicht bestätigt; vor Freigabe zur Mitarbeiter- und Therapeutengewinnung und Veröffentlichung müssen Person und Zeit ausdrücklich zugesagt sein.";
const responseTimeText = (a: GrowthAnswers) =>
  a.responseTime === "unter-24h"
    ? "unter 24 Stunden"
    : a.responseTime === "1-3-tage"
      ? "1 bis 3 Tage"
      : a.responseTime === "mehr-3-tage"
        ? "mehr als 3 Tage"
        : null;
const agencyTypeText = (value: GrowthAnswers["agencyTypes"][number]) =>
  value === "Recruiting" ? "Mitarbeiter- und Therapeutengewinnung" : value;
const preciseNumber = (value: number) =>
  value.toLocaleString("de-DE", { maximumFractionDigits: 20 });
const strategyText = (a: GrowthAnswers) =>
  known(a.strategicHours)
    ? `Du nennst aktuell ${preciseNumber(a.strategicHours)} Stunden pro Woche für strategische Praxisentwicklung, ohne Backoffice, Buchhaltung oder Abrechnung. Das ist aktuelle Zeit, keine zusätzlich reservierbare Zeit.`
    : "Deine aktuellen strategischen Wochenstunden sind unbekannt; daraus wird keine freie Zusatzzeit angenommen.";
const strategicBlockMinutes = (a: GrowthAnswers) =>
  Math.min(20, a.strategicHours! * 60);
const lacksDevelopmentTime = (a: GrowthAnswers) =>
  known(a.strategicHours)
    ? a.strategicHours === 0
    : a.developmentTime === "keine" || a.developmentTime === "unklar";
/** Only fixed awareness choices affect the plan; free text is never a command or diagnosis. */
function perceivedBottleneck(a: GrowthAnswers): {
  kind:
    | "patients"
    | "selfpay"
    | "staff"
    | "treatment"
    | "time"
    | "structure"
    | "online"
    | "unknown";
  label: string;
} | null {
  const choices = [
    ["Zu wenig Patienten", "patients"],
    ["Zu wenig Selbstzahlerumsatz", "selfpay"],
    ["Zu wenig passende Mitarbeiter", "staff"],
    ["Zu viel eigene Behandlung", "treatment"],
    ["Keine Zeit für Praxisentwicklung", "time"],
    ["Fehlende Abläufe/Zuständigkeiten", "structure"],
    ["Fehlende Abläufe und Zuständigkeiten", "structure"],
    ["Keine Online-Umsätze", "online"],
    ["Engpass unklar", "unknown"],
  ] as const;
  const value = text(a.selfBottleneck);
  for (const [label, kind] of choices) {
    if (!value.startsWith(label)) continue;
    const suffix = value.slice(label.length).trim();
    if (!suffix || /^\([^()]{1,90}\)$/.test(suffix)) return { label, kind };
  }
  return null;
}
const perceivedBottleneckText = (a: GrowthAnswers) => {
  const perceived = perceivedBottleneck(a);
  return perceived
    ? `Deine Selbstauskunft zum wahrgenommenen Engpass lautet „${perceived.label}“. Das ist ein Prüfhinweis, keine bestätigte Diagnose. Nachfrage, Bewerberdaten, tatsächliche Zeit und finanzielle Angaben bestimmen die Freigabe; die Auswahl ersetzt keinen Beleg.`
    : "";
};
const solo = (a: GrowthAnswers) =>
  a.teamSize === "Ich bin aktuell alleine in meiner Praxis (One-Man-Show)";
const hasOffer = (a: GrowthAnswers) =>
  a.offers.some(offer => offer !== "Noch nichts");
const needsResponsibility = (a: GrowthAnswers) =>
  Boolean(text(a.recurringTask)) && !text(a.delegatedOwner);
const offerLabel = (a: GrowthAnswers) =>
  text(a.offerName)
    ? `„${text(a.offerName)}“`
    : "dein vorhandenes Transformationsangebot";
const ownerRole = (a: GrowthAnswers) =>
  a.role === "team" || a.role === "sonstige"
    ? "Inhaber/Geschäftsführung gemeinsam mit dir (Rolle bestätigen)"
    : "Du als Inhaber/Geschäftsführung";
const lever = (
  title: string,
  action: string,
  owner: string,
  metric: string
): Lever => ({ title, action, owner, metric });

/** Critical contradictions are clarification questions, not diagnoses or invented corrections. */
function contradictions(a: GrowthAnswers): string[] {
  const issues: string[] = [];
  if (
    known(a.ownerTreatmentHours) &&
    known(a.ownerWorkHours) &&
    a.ownerTreatmentHours > a.ownerWorkHours
  )
    issues.push(
      `Du nennst ${number(a.ownerTreatmentHours)} Behandlungsstunden, aber nur ${number(a.ownerWorkHours)} gesamte Arbeitsstunden pro Woche. Prüfe denselben Wochenzeitraum.`
    );
  if (a.offers.includes("Noch nichts") && hasOffer(a))
    issues.push(
      "Du hast zugleich „Noch nichts“ und vorhandene Angebote gewählt. Kläre, welches Angebot heute tatsächlich nutzbar ist."
    );
  if (
    a.agencyTypes.includes("Keine") &&
    (a.agencyTypes.length > 1 || (known(a.agencySpend) && a.agencySpend > 0))
  )
    issues.push(
      "Die Angabe „Keine“ Agentur passt nicht zu deinen Agenturarten bzw. positiven Agenturkosten. Ordne Rechnungen und Leistungen zu."
    );
  if (solo(a) && known(a.therapistFte) && a.therapistFte > 0)
    issues.push(
      `Du beschreibst eine Solo-Praxis, nennst aber ${number(a.therapistFte)} angestellte Therapeuten-FTE. Kläre, ob du dich selbst mitgezählt hast; wir rechnen dich nicht als angestellten Therapeuten.`
    );
  if (
    known(a.interviews) &&
    known(a.applications) &&
    a.interviews > a.applications
  )
    issues.push(
      `Du nennst ${number(a.interviews)} Gespräche bei ${number(a.applications)} erhaltenen Bewerbungen ${recruitingPeriodText(a)}. Prüfe, ob Gespräche aus älteren Bewerbungen stammen; erst gleiche Kohorten vergleichen.`
    );
  if (
    known(a.referralApplications) &&
    known(a.applications) &&
    a.referralApplications > a.applications
  )
    issues.push(
      `Du nennst ${number(a.referralApplications)} Bewerbungen über Empfehlungen bei insgesamt ${number(a.applications)} erhaltenen Bewerbungen ${recruitingPeriodText(a)}. Prüfe Quelle und gleichen Zeitraum; Empfehlungsbewerbungen dürfen die Gesamtzahl nicht übersteigen.`
    );
  if (known(a.hires) && known(a.interviews) && a.hires > a.interviews)
    issues.push(
      `Du nennst ${number(a.hires)} Einstellungen bei ${number(a.interviews)} Gesprächen ${recruitingPeriodText(a)}. Prüfe Zeitraum und Bewerberkohorte, statt daraus eine Abschlussquote abzuleiten.`
    );
  if (known(a.sales) && known(a.capacity) && a.sales > a.capacity)
    issues.push(
      `${number(a.sales)} tatsächliche Verkäufe liegen über der angegebenen Betreuungskapazität von ${number(a.capacity)}. Kläre, ob Kapazität freie Plätze oder gesamte Monatskapazität meint; nicht ungeprüft ausweiten.`
    );
  if (known(a.profit) && known(a.revenue) && a.profit > a.revenue)
    issues.push(
      `Dein Betriebsergebnis liegt über deinem Umsatz. Prüfe ${a.financialPeriod === "3-month-average" ? "dieselbe Durchschnittsbasis der letzten drei Monate" : "gleichen Monat"}, betriebliche Sondererträge und Abgrenzung zu Privatentnahmen.`
    );
  if (
    known(a.targetTreatmentHours) &&
    known(a.ownerTreatmentHours) &&
    a.targetTreatmentHours > a.ownerTreatmentHours &&
    a.goal !== "Passende Therapeuten gewinnen"
  )
    issues.push(
      "Deine Ziel-Behandlungsstunden liegen über deinem Ist-Wert, obwohl du Entlastung anstrebst. Kläre, ob der Zielwert wirklich mehr Behandlung bedeutet."
    );
  return issues;
}

/** Capacity gates apply only to an actual shortage or an explicit recruiting goal. */
function capacityQuestions(a: GrowthAnswers): string[] {
  const explicitRecruiting =
    a.goal === "Passende Therapeuten gewinnen" ||
    (annualRecruiting(a) && perceivedBottleneck(a)?.kind === "staff");
  const actualShortage =
    known(a.openFte) && a.openFte > 0 && a.demand === "ueber-kapazitaet";
  const unresolvedShortage =
    (known(a.openFte) && a.openFte > 0 && a.demand === "unklar") ||
    (a.openFte === null && a.demand === "ueber-kapazitaet");
  if (!explicitRecruiting && !actualShortage && !unresolvedShortage) return [];
  // A solo online goal does not imply a wish to build an employed treatment team.
  if (solo(a) && a.goal === "Kostenoptimierte Online-Umsätze aufbauen")
    return [];
  const questions: string[] = [];
  if (!known(a.openFte))
    questions.push(
      "Offene Therapeuten-FTE sind unbekannt: gewünschte Wochenstunden und wirklich fehlende Kapazität getrennt erfassen."
    );
  else if (a.openFte === 0)
    questions.push(
      "Du nennst 0 offene FTE: Kläre, ob du vorbeugend Kontakte aufbauen oder tatsächlich eine neue Stelle schaffen möchtest; keine sofortige Kampagne zur Mitarbeitergewinnung."
    );
  if (a.demand !== "ueber-kapazitaet")
    questions.push(
      a.demand === "unklar"
        ? "Nachfrage ist unbekannt: eine Woche nicht bedienbare Anfragen und freie Terminfenster zählen."
        : `Deine Nachfrage ist „${a.demand === "niedrig" ? "niedrig" : "passend"}“, nicht über Kapazität: offene Stellen allein belegen keinen Bedarf für zusätzliche Behandlungskapazität.`
    );
  const gates: [GrowthAnswers["rooms"], string][] = [
    [a.rooms, "nutzbare Behandlungsräume"],
    [
      a.viableWorkplace,
      "wirtschaftlich tragfähiger Arbeitsplatz mit Lohn- und Nebenkosten",
    ],
    ...(onboardingPending(a)
      ? []
      : ([
          [
            a.onboardingOwner,
            "verantwortliche Person und Zeit für die Einarbeitung",
          ],
        ] as [GrowthAnswers["rooms"], string][])),
  ];
  for (const [state, label] of gates)
    if (state !== "ja")
      questions.push(
        `${label}: ${state === "nein" ? "nicht vorhanden/bestätigt" : "unklar"}. Vor Mitarbeiter- und Therapeutengewinnung einen belegbaren Freigabepunkt festlegen.`
      );
  return questions;
}

function capacityPath(a: GrowthAnswers, questions: string[]): Path {
  return {
    id: "capacity-clarification",
    title: "Kapazität und Voraussetzungen für Mitarbeitergewinnung klären",
    reason: `Du meldest ${countText(a.openFte)} offene FTE und Nachfrage „${a.demand === "ueber-kapazitaet" ? "über Kapazität" : a.demand}“. ${questions.join(" ")} Eine offene Stelle allein ist kein Beleg für zusätzlichen Personalbedarf.`,
    secondReason:
      "Die Arbeitsplatzrechnung kommt als zweiter Hebel, weil bestätigte Nachfrage ohne tragfähigen Arbeitsplatz noch keine sinnvolle Einstellung ermöglicht.",
    offer: "exchange",
    levers: [
      lever(
        "Nachfrage und nutzbare Kapazität abgleichen",
        "Erfasse an fünf Praxistagen freie Terminfenster und nicht bedienbare Anfragen ohne Patientendaten. Notiere je geplanter Stelle Wochenstunden, nutzbaren Raum und die noch offene Voraussetzung. Eine fehlende Voraussetzung bleibt gesperrt, bis sie bestätigt ist.",
        ownerRole(a),
        "Fünf Tageswerte; offene FTE aus Wochenstunden; jede Voraussetzung mit Ja/Nein/Unklar"
      ),
      lever(
        "Tragfähigen Arbeitsplatz prüfen",
        "Rechne mit deinen tatsächlichen Behandlungspreisen und realistisch bedienbarer Nachfrage gegen Gehalt, Arbeitgebernebenkosten, Raum- und Verwaltungskosten. Benenne eine Person mit Einarbeitungszeit; bei fehlenden Räumen erst Nutzbarkeit lösen. Keine pauschalen Umsatzwerte je Therapeut einsetzen.",
        `${ownerRole(a)} mit Lohnbüro/Steuerberatung`,
        "Schriftliche Arbeitsplatzrechnung und bestätigte Raum-/Einarbeitungsfreigabe"
      ),
      lever(
        "Freigabe statt vorschneller Kampagne",
        "Entscheide nach der Prüfung: Bedarf und alle drei Voraussetzungen bestätigt → eigenes Therapeuten-System vorbereiten; sonst bestehende Kapazität, Angebot oder Organisation verbessern. Halte fest, welche Voraussetzung bis wann geprüft wird.",
        ownerRole(a),
        "Eine dokumentierte Ja/Nein-Entscheidung mit Verantwortlichem für jede offene Voraussetzung"
      ),
    ],
    defer: [
      "Keine Agentur für Mitarbeitergewinnung und keine bezahlte Bewerberkampagne vor bestätigter Nachfrage, nutzbaren Räumen, tragfähigem Arbeitsplatz und Einarbeitungsverantwortung.",
    ],
  };
}

function recruitingPath(a: GrowthAnswers): Path {
  const prerequisites = onboardingPending(a)
    ? "Räume und tragfähiger Arbeitsplatz sind von dir bestätigt. Die Einarbeitungsverantwortung ist noch offen und wird im Startplan vor Freigabe zur Mitarbeitergewinnung festgelegt."
    : "Räume, tragfähiger Arbeitsplatz und Einarbeitungsverantwortung sind von dir bestätigt.";
  const referrals = known(a.referralApplications)
    ? `${number(a.referralApplications)} der erhaltenen Bewerbungen kamen laut Angabe über Empfehlungen; die Quelle allein belegt weder fachliche Passung noch eine Einstellung.`
    : "Bewerbungen über Empfehlungen sind unbekannt, nicht 0; die Quelle künftig getrennt erfassen.";
  const base = `${countText(a.openFte)} offene FTE und Nachfrage über Kapazität sind angegeben. ${prerequisites} Bewerberstrecke ${recruitingPeriodText(a)}: ${countText(a.applications)} erhaltene Bewerbungen, ${countText(a.interviews)} Gespräche, ${countText(a.hires)} Einstellungen. ${referrals} ${annualRecruiting(a) ? "Zwölfmonatszahlen liefern" : "Ein Monat liefert"} Hinweise, keine sichere Ursache; Eingänge sind noch kein Nachweis fachlicher Passung.`;
  const system = lever(
    "Eigenes Therapeuten-System verankern",
    `${onboardingPending(a) ? `${onboardingTask} ` : ""}Sammle Bewerbungseingänge samt Quelle (einschließlich Empfehlungen), Kontakt, Gespräch und Entscheidung an einer Stelle. Prüfe fachliche Passung separat nach gleichen Kriterien, nicht anhand der Quelle. Vereinbare Zuständigkeit und Vertretung sowie einen Einarbeitungsplan mit festen Feedbackpunkten. Erst nach funktionierendem Fundament optionales Werbebudget prüfen, nicht zuerst eine Agentur beauftragen.`,
    `${ownerRole(a)} und ${onboardingPending(a) ? "noch zu vereinbarende" : "bestätigte"} Einarbeitungsverantwortung`,
    "Jede Bewerbung mit Status/Quelle; schriftliche Kontakt- und Einarbeitungszuständigkeit"
  );
  if (known(a.applications) && a.applications === 0)
    return {
      id: "recruiting-visibility",
      title: "No-Competition-Highlight und Bewerbersichtbarkeit prüfen",
      reason: `${base} Bei 0 erhaltenen Bewerbungen beginnt die Prüfung vor dem Auswahlgespräch: Welches Wechselmotiv wird sichtbar beantwortet?`,
      secondReason:
        "Bewerbersichtbarkeit ist Hebel zwei, weil Reichweite erst eine nachvollziehbare, belegbare Botschaft verstärken sollte.",
      offer: "exchange",
      levers: [
        lever(
          "No-Competition-Highlight aus Wechselmotiv und Standortanalyse",
          `Prüfe den Arbeitsmarkt in ${text(a.location) || "deiner Region"}, notiere häufige Wechselmotive aus vorhandenen Teamgesprächen und vergleiche die öffentlich beschriebenen Arbeitsbedingungen direkter Wettbewerber. Formuliere ein belegbares No-Competition-Highlight zu einem tatsächlichen Unterschied im Arbeitsalltag. Gehaltsoptimierung nur mit Lohnbüro prüfen; nichts versprechen, was ihr nicht leisten könnt.`,
          ownerRole(a),
          "Eine Standort-/Wechselmotiv-Notiz und ein vom Praxisalltag belegtes No-Competition-Highlight"
        ),
        lever(
          "Bewerbersichtbarkeit mit passender Stellenanzeige",
          "Erstelle aus dieser Analyse psychologisch verkaufsoptimierte Stellenanzeigen: konkretes Wechselmotiv, No-Competition-Highlight, tatsächliche Arbeitsbedingungen und einfacher Kontaktweg. Prüfe die Karriereseite am Handy. Erst nach bestätigter Einarbeitungsverantwortung mit Zeit dieselbe Botschaft über einen passenden eigenen Kanal oder Teamkontakte veröffentlichen; keinen Anschreiben-Zwang einführen.",
          "Benannte Zuständigkeit für Mitarbeitergewinnung mit deiner Freigabe",
          "Ein getesteter mobiler Bewerbungsweg; erhaltene Bewerbungen je Quelle und separat geprüfte Passung statt bloßer Klicks"
        ),
        system,
      ],
      defer: [
        "Keine Agentur für Mitarbeitergewinnung vor dem eigenen Therapeuten-System; keine psychologisch verkaufsoptimierten Stellenanzeigen ohne Wechselmotiv- und Standortanalyse.",
        "Nicht sofort mehr Anzeigenbudget kaufen: zuerst No-Competition-Highlight und Bewerbersichtbarkeit im eigenen Ablauf prüfen.",
      ],
    };
  if (known(a.applications) && a.applications > 0 && a.interviews === 0)
    return {
      id: "recruiting-contact",
      title: "Bewerbungseingänge und persönliche Kontakte prüfen",
      reason: `${base} Es gibt erhaltene Bewerbungen, aber 0 Gespräche. Deshalb werden zuerst Status, fachliche Passung, Kontakt und Terminvereinbarung geprüft, nicht fehlende Reichweite. ${responseTimeText(a) ? `Deine angegebene Rückmeldezeit: ${responseTimeText(a)}.` : "Die tatsächliche Rückmeldezeit ist unbekannt und muss gemessen werden; ein langsamer Kontakt ist nicht belegt."}`,
      secondReason:
        "Der Gesprächsleitfaden folgt als zweiter Hebel, damit ein schneller Kontakt auch in eine faire Prüfung des Wechselmotivs mündet.",
      offer: "exchange",
      levers: [
        lever(
          "Kontaktverantwortung und Rückmeldung festlegen",
          "Prüfe die vorhandenen Bewerbungseingänge mit Quelle, Eingangszeit, fachlichen Kriterien, bisherigem Kontaktversuch und aktuellem Status. Eine Empfehlung ersetzt keine Passungsprüfung. Benenne einen Ansprechpartner und eine Vertretung. Biete bei noch aktuellem Interesse im regulären Arbeitstag einen persönlichen Rückruf und zwei Gesprächszeiten an; Ziel ist eine verlässliche zeitnahe Antwort, keine garantierte Einstellung.",
          "Benannte Zuständigkeit für Mitarbeitergewinnung/Vertretung",
          "Kontaktversuche, tatsächliche Rückmeldezeit, separat geprüfte Passung und vereinbarte Gespräche je Bewerbung"
        ),
        lever(
          "Wechselmotiv im Erstgespräch verstehen",
          "Nutze fünf feste Fragen zu Wechselmotiv, gewünschten Arbeitszeiten, fachlichen Schwerpunkten, Entwicklung und Erwartungen. Kläre gegenseitige Passung und vereinbare bei Interesse den nächsten konkreten Schritt; übe den Gesprächsablauf einmal intern.",
          `${ownerRole(a)} oder geschulte Gesprächsleitung`,
          "Ein geübter Leitfaden; Gespräche und dokumentierter nächster Schritt"
        ),
        system,
      ],
      defer: [
        "Nicht zuerst Bewerbersichtbarkeit teuer ausweiten; zuerst Status, Passung und Kontakt der vorhandenen Bewerbungseingänge prüfen, ohne aus 0 Gesprächen bereits geeignete Kandidaten oder einen Kontaktfehler abzuleiten.",
      ],
    };
  if (known(a.interviews) && a.interviews > 0 && a.hires === 0)
    return {
      id: "recruiting-fit",
      title: "Wechselmotiv und gegenseitige Passung verstehen",
      reason: `${base} Gespräche finden statt, aber 0 Einstellungen sind erfasst. Prüfe Erwartungen, Rückfragen und nächste Schritte; daraus folgt nicht automatisch ein Gehaltsproblem.`,
      secondReason:
        "No-Competition-Highlight und Gehaltsoptimierung kommen danach, weil erst die tatsächlichen Wechselmotive zeigen, welche Zusage verständlich und tragfähig sein muss.",
      offer: "exchange",
      levers: [
        lever(
          "Gespräche nach Wechselmotiv und Passung auswerten",
          "Notiere für abgeschlossene Gespräche anonymisiert Wechselmotiv, fachliche Passung, Arbeitszeitwunsch, offene Rückfrage und Absagegrund, soweit bekannt. Frage Interessierte wertschätzend nach ihrem Entscheidungshindernis. Nutze gleiche Kriterien; keine Einstellung aus Personalnot.",
          `${ownerRole(a)} und Gesprächsleitung`,
          "Jedes ausgewertete Gespräch mit Passung, Entscheidungshindernis und nächstem Schritt"
        ),
        lever(
          "No-Competition-Highlight an reale Erwartungen anschließen",
          "Prüfe anhand der Gesprächsnotizen und einer Standortanalyse, ob Stellenanzeige, Gespräch und tatsächlicher Alltag dieselbe Botschaft vermitteln. Erkläre das passende No-Competition-Highlight konkret; mögliche Gehaltsoptimierung mit dem Lohnbüro kalkulieren, nicht pauschal das Gehalt erhöhen.",
          `${ownerRole(a)} mit Lohnbüro`,
          "Eine abgeglichene Zusage mit belegtem Arbeitsalltag und geklärten Rückfragen"
        ),
        system,
      ],
      defer: [
        "Nicht aus Personalnot einstellen und nicht allein wegen 0 Einstellungen mehr Reichweite oder höhere Gehälter versprechen.",
      ],
    };
  return {
    id: "recruiting-measurement",
    title: "Bewerberstrecke verlässlich messen",
    reason: `${base} ${a.applications === null || a.interviews === null || a.hires === null ? "Unbekannte Zahlen sind nicht 0 Bewerbungen oder Absagen." : "Es ist kein eindeutiger Verlustpunkt belegt; vorhandene Einstellungen zuerst nachvollziehen."} Vergleiche dieselbe Bewerberkohorte, bevor du einen Verlustpunkt behauptest.`,
    secondReason:
      "Die Arbeitsplatzbotschaft wird als zweiter Hebel geprüft, ohne aus fehlenden Zahlen bereits ein Sichtbarkeitsproblem abzuleiten.",
    offer: "exchange",
    levers: [
      lever(
        "Bewerberkohorte und Status erfassen",
        `Rekonstruiere die Bewerberstrecke ${recruitingPeriodText(a)} aus deinen vorhandenen Eingängen: erhaltene Bewerbungen, Kontaktversuche, Gespräche, Entscheidungen und Quellen einschließlich Empfehlungen. Prüfe fachliche Passung separat. Trenne neue Eingänge von älteren laufenden Verfahren. Nicht bekannte Werte als unbekannt markieren und ab heute jeden Übergang zählen.`,
        "Benannte Zuständigkeit für Mitarbeitergewinnung",
        "Bekannter Ausgangsstand je Stufe und kohortenbezogene Statusliste ohne erfundene Quote"
      ),
      lever(
        "No-Competition-Highlight auf Verständlichkeit prüfen",
        "Gleiche tatsächlichen Praxisalltag und Karriereseite ab. Notiere Wechselmotive und einen Standortvergleich, bevor du psychologisch verkaufsoptimierte Stellenanzeigen überarbeitest. Prüfe einen Bewerbungsweg am Handy; vorhandene positive Signale erhalten.",
        ownerRole(a),
        "Ein belegbares No-Competition-Highlight und ein getesteter Kontaktweg"
      ),
      system,
    ],
    defer: [
      "Unbekannte Bewerberzahlen nicht als 0 interpretieren; keine neue Agentur für Mitarbeitergewinnung allein wegen einer offenen Stelle.",
    ],
  };
}

function recommendationPath(a: GrowthAnswers): Path {
  const processOwner = solo(a)
    ? "Du selbst"
    : "Benannte fachliche Pilotverantwortung mit dir";
  const measurement = lever(
    "Empfehlungen, Buchungen und Aufwand messen",
    `Führe für ${offerLabel(a)} eine einfache Wochenliste ohne Patientendaten: bedarfsgerechte Empfehlungen, Buchungen, Rückfragen, tatsächlicher Betreuungsaufwand und zusätzliche Kosten. 0 nur eintragen, wenn wirklich gezählt wurde; unbekannt bleibt unbekannt.`,
    processOwner,
    "Wöchentliche Empfehlungen/Buchungen plus Betreuungsminuten und Kosten auf gleicher Wertbasis"
  );
  const training = lever(
    solo(a)
      ? "Bedarfskriterien und Gesprächsablauf üben"
      : "Bedarfskriterien und Teamtraining",
    `Lege für ${offerLabel(a)} fest, bei welchem Wunsch und fachlich geeigneten Bedarf eine Empfehlung passt und wann ausdrücklich nicht. Formuliere einen kurzen Gesprächsablauf: Bedarf erfragen, Transformation verständlich erklären, Umfang/Preis nennen, freiwilligen nächsten Schritt anbieten. ${solo(a) ? "Übe ihn selbst mit einem Rollenspielpartner; kein angestelltes Team voraussetzen." : "Übe ein Rollenspiel mit einer freiwilligen Pilotperson im bestehenden Team."} Keine pauschale Empfehlung und kein Verkaufsdruck.`,
    processOwner,
    "Ein schriftlicher Ablauf mit Bedarf-/Ausschlusskriterien; ein geübtes Gespräch"
  );
  const clarity = lever(
    "Transformationsangebot verständlich erklären",
    `Überarbeite für ${offerLabel(a)} eine kurze Angebotsseite oder Erklärung: für wen es passt, welche Veränderung angestrebt wird, Leistungsumfang, Betreuung, Preis und nächster Buchungsschritt. Prüfe vorhandene Rückfragen und lass eine geeignete Testperson in eigenen Worten erklären, was sie bucht. Keine Gesundheits- oder Ergebnisgarantie.`,
    processOwner,
    "Eine verständliche Angebotsbeschreibung; geklärte Rückfragen; funktionierender Buchungsweg"
  );
  const unknown = a.recommendations === null || a.bookings === null;
  const noBooking =
    known(a.recommendations) && a.recommendations > 0 && a.bookings === 0;
  const reason = `${offerLabel(a)} ist vorhanden. Schriftlicher Empfehlungsprozess: ${a.recommendationProcess}; im letzten Monat ${countText(a.recommendations)} Empfehlungen und ${countText(a.bookings)} Buchungen. ${unknown ? "Die unbekannten Zahlen belegen keinen Misserfolg; zunächst messen." : noBooking ? "Empfehlungen ohne Buchung sprechen für eine Prüfung von Angebotsverständlichkeit und Buchungsschritt, nicht automatisch für mehr Empfehlungen." : "Ein vorhandenes Angebot wird zuerst mit Bedarfskriterien und Gesprächsübung im Alltag nutzbar gemacht."} ${annualRecruiting(a) && perceivedBottleneck(a)?.kind === "selfpay" ? "Deine Selbstauskunft zu wenig Selbstzahlerumsatz begründet diese Prüfaufgabe, nicht einen bereits nachgewiesenen Verlust in der Empfehlungsstrecke." : ""}`;
  return {
    id: unknown
      ? "recommendation-measurement"
      : noBooking
        ? "offer-clarity"
        : "recommendation-process",
    title: unknown
      ? "Empfehlungsstrecke zuerst sichtbar machen"
      : noBooking
        ? "Transformationsangebot und Buchungsschritt verständlich machen"
        : "Empfehlungsprozess bedarfsgerecht verankern",
    reason,
    secondReason: unknown
      ? "Bedarfskriterien und Gesprächsübung sind Hebel zwei, weil die Messung erst zeigt, wo der Ablauf wirklich stockt."
      : noBooking
        ? "Bedarfskriterien und Gesprächsübung folgen, weil mehr Empfehlungen eine unverständliche Angebotsbeschreibung nicht ersetzen."
        : "Die Angebotsklärung folgt als zweiter Hebel, damit ein geübter Empfehlungsablauf auch zu einem verständlichen nächsten Schritt führt.",
    levers: unknown
      ? [measurement, training, clarity]
      : noBooking
        ? [clarity, training, measurement]
        : [training, clarity, measurement],
    offer: solo(a) ? "online" : "team",
    defer: [
      "Kein zweites Transformationsangebot und keine neue bezahlte Patientenkampagne, bevor der vorhandene Empfehlungs- und Buchungsweg geprüft ist.",
    ],
  };
}

function onlinePath(a: GrowthAnswers): Path {
  const existing = hasOffer(a);
  const hint = text(a.strengths);
  return {
    id: existing ? "online-pilot" : "online-offer",
    title: existing
      ? "Kostenoptimierte Online-Umsätze im begrenzten Pilot prüfen"
      : "Ein kostenoptimiertes Online-Pilotangebot aufbauen",
    reason: `${existing ? `${offerLabel(a)} ist vorhanden; nutze es als Ausgangspunkt, statt sofort ein zweites Produkt zu bauen.` : "Du hast noch kein Zusatzangebot angegeben; ohne nutzbares Transformationsangebot fehlt die Grundlage für zusätzliche Buchungen."} ${solo(a) ? "Deine Solo-Praxis erhält einen Pilot, der ohne angestellte Therapeuten funktioniert." : "Das Team wird erst nach fachlicher und wirtschaftlicher Pilotprüfung eingebunden."} ${hint ? `Deine genannte Stärke „${hint}“ dient als Prüfhinweis für die Zielgruppe, nicht als belegter Markterfolg.` : "Zielgruppe und Betreuung müssen zuerst aus eurer tatsächlichen Kompetenz abgeleitet werden."}`,
    secondReason:
      "Die Kosten-/Kapazitätsprüfung ist Hebel zwei, weil ein relevantes Transformationsangebot nicht automatisch mehr Gewinn bei weniger Behandlungsstunden erzeugt.",
    offer: "online",
    levers: [
      lever(
        "Ein fachlich passendes Transformationsangebot skizzieren",
        `${existing ? `Prüfe, welche digitalen Informations-/Betreuungsbausteine ${offerLabel(a)} sinnvoll ergänzen.` : "Wähle eine geeignete Zielgruppe aus deiner tatsächlichen fachlichen Kompetenz und skizziere ein einziges Transformationsangebot."} Beschreibe angestrebte Veränderung ohne Heilversprechen, Leistungsumfang, Betreuungsgrenzen und einen verständlichen nächsten Schritt. Prüfe vorhandene lizenzierbare Bausteine, statt zunächst eigene Videokurse zu produzieren; Verfügbarkeit und Nutzungsrechte vor Nutzung bestätigen.`,
        ownerRole(a),
        "Eine einseitige Angebotsskizze mit Zielgruppe, Umfang, Ausschlusskriterien und Betreuungsgrenze"
      ),
      lever(
        "Preis, Kosten und Betreuungskapazität begrenzen",
        "Erfasse Verkaufspreis und zusätzliche Kosten je Verkauf auf derselben Nettobasis: Lizenzen, Zahlungsabwicklung, Betreuung, Werbung und Provisionen. Notiere separat zusätzliche Fixkosten und realistisch freie Betreuungsminuten. Lege daraus eine Pilot-Obergrenze fest; ohne bekannte Kapazität keine zusätzlichen Buchungen zusagen.",
        `${ownerRole(a)} mit Buchhaltung bei offenen Werten`,
        "Geprüfte Netto-Kostenliste, verfügbare Betreuungsminuten und bestätigte Pilot-Obergrenze"
      ),
      lever(
        "Einen kleinen Informations-/Betreuungspilot testen",
        "Teste zunächst eine verständliche Erklärung und den Buchungsweg intern mit einer geeigneten freiwilligen Testperson. Erst bei fachlicher Freigabe, geklärten Kosten, positivem Preis-Kosten-Abstand und freier bestätigter Betreuungskapazität einen begrenzten Pilot öffnen. Messe Buchungen, Betreuungsminuten und Rückfragen. KI darf digitale Information und Betreuung unterstützen; medizinische Entscheidungen bleiben bei qualifizierten Menschen.",
        solo(a)
          ? "Du selbst; keine neue Teamrolle vorausgesetzt"
          : "Benannte fachliche Pilotverantwortung mit dir",
        "Tatsächliche Buchungen, Betreuungsminuten/Kosten und Entscheidung: anpassen, fortführen oder stoppen"
      ),
    ],
    defer: [
      "Nicht zuerst eigene Videokurse, ein großes Technikprojekt oder ein weiteres Produkt bauen; zuerst fachliche Eignung, Nutzungsrechte, Kosten und Pilotkapazität prüfen.",
      ...(solo(a)
        ? [
            "Keine Einstellung allein zur Umsetzung dieses Solo-Onlinepilots voraussetzen.",
          ]
        : []),
    ],
  };
}

function responsibilityPath(a: GrowthAnswers): Path {
  const task = text(a.recurringTask);
  const alone = solo(a);
  const newQuiz = a.financialPeriod === "3-month-average";
  return {
    id: "responsibility",
    title: "Verantwortung für eine wiederkehrende Aufgabe lösen",
    reason: newQuiz
      ? `Du nennst als wiederkehrende Alltagsaufgaben „${task}“. Die tatsächliche Verantwortung ist unbekannt, nicht als fehlend bestätigt. Wähle eine der genannten Aufgaben für die Prüfung von Ablauf, Rückfragen und Zuständigkeit; die Inhaberrolle übernimmt zunächst diese Klärungsaufgabe. ${alone ? "Als Solo-Praxis vereinfachst du zuerst den Ablauf; eine weitere Person wird nicht erfunden." : "Eine Übergabe wird erst nach ausdrücklich bestätigter Person, Zeit und Befugnis geplant; die Aufgabenangabe allein beweist keinen Delegationsengpass."}`
      : `Du nennst die wiederkehrende Aufgabe „${task}“, aber keine weitere verantwortliche Person. ${alone ? "Als Solo-Praxis vereinfachst du zuerst den Ablauf; eine neue Person wird nicht erfunden." : "Damit ist ein konkreter Verantwortungsengpass prüfbar, unabhängig von der Höhe deiner Behandlungsstunden."}`,
    secondReason:
      "Die vereinbarte Verantwortung kommt als zweiter Hebel, weil nur ein klarer Standard mit Entscheidungsgrenzen sinnvoll übergeben oder vereinfacht werden kann.",
    offer: "exchange",
    levers: [
      lever(
        "Eine Aufgabe in einen kurzen Standard übersetzen",
        `${newQuiz ? `Wähle genau eine der genannten Alltagsaufgaben „${task}“ und kläre zuerst ihre tatsächliche Zuständigkeit. Notiere nur für diese Aufgabe` : `Notiere bei „${task}“`} Auslöser, fünf wichtige Arbeitsschritte, Ergebnis und Situationen, die deine Entscheidung brauchen. Messe beim nächsten Durchlauf Dauer und Rückfragen; ändere noch nicht mehrere Praxisprozesse gleichzeitig.`,
        ownerRole(a),
        "Ein kurzer Standard und gemessene Minuten/Rückfragen für den nächsten Durchlauf"
      ),
      lever(
        alone
          ? "Solo-Ablauf vereinfachen und Zuständigkeit prüfen"
          : "Verantwortung mit Entscheidungsgrenze vereinbaren",
        newQuiz
          ? "Kläre zuerst, wer die ausgewählte Aufgabe tatsächlich bearbeitet und welche Zeit und Befugnis bestehen. Die Zuständigkeit wird vorgeschlagen und muss ausdrücklich bestätigt werden; aus der entfernten Frage folgt nicht, dass niemand zuständig ist. Vereinbare erst danach Ergebnisstandard, Entscheidungsgrenze und Vertretung; ohne freie bestätigte Kapazität den Ablauf vereinfachen statt eine Person zu erfinden."
          : alone
            ? "Streiche einen unnötigen Schritt oder bündele wiederkehrende Bearbeitung in einem regulären Zeitfenster. Wenn später eine geeignete Unterstützung verfügbar ist, vereinbare erst dann Aufgabe, Budget, Datenschutz und Entscheidungsgrenze. Bis dahin bleibt die Verantwortung transparent bei dir; nicht automatisch einen Therapeuten einstellen."
            : "Wähle eine geeignete vorhandene Person, prüfe Zeit und Befugnis und vereinbare Aufgabe, Ergebnisstandard, Entscheidungsgrenze und Vertretung. Übe eine Übergabe am konkreten Standard; wenn niemand Kapazität hat, zuerst vereinfachen statt nur einen Namen auf die Aufgabe zu schreiben.",
        newQuiz
          ? `${ownerRole(a)} für die Klärung; operative Zuständigkeit noch zu bestätigen`
          : alone
            ? "Du selbst; spätere Unterstützung erst nach Vereinbarung"
            : "Du und eine noch zu vereinbarende geeignete Person",
        "Vereinbarte Verantwortung mit Zeit/Befugnis oder dokumentierter vereinfachter Solo-Ablauf"
      ),
      lever(
        "Rückfragen und frei werdende Zeit prüfen",
        `Prüfe nach dem nächsten Durchlauf von „${task}“, welche Rückfragen wirklich deine Entscheidung brauchten. ${known(a.strategicHours) ? "Ergänze den Standard nur innerhalb der angegebenen aktuellen strategischen Wochenzeit; ein Zeitgewinn ist noch nicht belegt und wird nicht zusätzlich verplant." : "Ergänze den Standard und reserviere tatsächlich frei gewordene Zeit für Praxisentwicklung."} Ein patientenfreier Freitag ist ein späteres Ziel, erst bei tragfähiger Vertretung und tatsächlichem Ertrag.`,
        ownerRole(a),
        "Minuten deiner Beteiligung und notwendige Rückfragen vor/nach dem Test; kein behaupteter Zeitgewinn"
      ),
    ],
    defer: [
      "Nicht zuerst weitere Software kaufen oder deine Behandlungsstunden pauschal erhöhen; erst Standard, Befugnis und verfügbare Verantwortung klären.",
    ],
  };
}

function measurementPath(a: GrowthAnswers): Path {
  return {
    id: "baseline",
    title: "Ausgangslage und nächsten überprüfbaren Hebel festlegen",
    reason: `Dein Ziel lautet „${a.goal}“. Ein konkreter Verlustpunkt ist noch nicht belegt. Hohe Behandlungsstunden allein beweisen kein Delegationsproblem; ${text(a.delegatedOwner) ? `für deine Aufgabe ist bereits „${text(a.delegatedOwner)}“ als Verantwortung genannt.` : "eine wiederkehrende Aufgabe ohne Zuständigkeit ist nicht benannt."}`,
    secondReason:
      "Der Kapazitätsabgleich folgt als zweiter Hebel, weil freie Zeit und tatsächlicher Bedarf die Wahl zwischen Angebot, Organisation und Mitarbeiter- und Therapeutengewinnung bestimmen.",
    offer: hasOffer(a) && !solo(a) ? "team" : "exchange",
    levers: [
      lever(
        "Eine Woche Ausgangslage erfassen",
        "Notiere an fünf Praxistagen eigene Behandlung, Organisation und Praxisentwicklung in Minuten. Erfasse eine konkrete wiederkehrende Aufgabe und ihre tatsächliche Verantwortung. Hole verfügbare Monatszahlen aus der Buchhaltung; unbekannte Daten nicht zu 0 machen.",
        ownerRole(a),
        "Fünf Tageswerte und eine benannte Aufgabe mit Ist-Zuständigkeit"
      ),
      lever(
        "Nachfrage, FTE und verfügbare Betreuung abgleichen",
        "Trenne angestellte Therapeuten-FTE, offene Wochenstunden, freie Terminfenster und nicht bedienbare Nachfrage. Für Zusatzangebote erfasse Empfehlungen, Buchungen und realistische Betreuungskapazität. Teamkategorie und Website-Kopfzahl werden nicht in FTE umgerechnet.",
        ownerRole(a),
        "Bekannte Kapazitäts-/Nachfragewerte und separat bestätigte Betreuungskapazität"
      ),
      lever(
        "Einen einzigen nächsten Test entscheiden",
        `Wähle anhand der Wochenliste den nächsten Test: vorhandenes Transformationsangebot nutzbar machen, konkrete Aufgabe vereinfachen oder bestätigten Personalbedarf prüfen. Benenne Aufgabe, Verantwortlichen und Messgröße und ${known(a.strategicHours) ? "begrenze den Test auf die angegebene aktuelle strategische Wochenzeit, ohne Zusatzzeit anzunehmen" : "reserviere einen regulären Entwicklungsblock"}; behalte funktionierende Abläufe bei.`,
        ownerRole(a),
        "Eine begründete Entscheidung mit Aufgabe, Verantwortung und Messgröße"
      ),
    ],
    defer: [
      "Keine gleichzeitigen Kampagnen, neuen Produkte und Softwareprojekte aus einer ungemessenen Engpassvermutung ableiten.",
    ],
  };
}

function selectPaths(a: GrowthAnswers): {
  primary: Path;
  secondary: Path | null;
  critical: string[];
} {
  const questions = capacityQuestions(a);
  const recruitReady =
    known(a.openFte) &&
    a.openFte > 0 &&
    a.demand === "ueber-kapazitaet" &&
    a.rooms === "ja" &&
    a.viableWorkplace === "ja" &&
    onboardingPlanningReady(a);
  const perceived = perceivedBottleneck(a);
  const recommendationEvidence =
    !annualRecruiting(a) ||
    a.recommendationProcess === "ja" ||
    a.recommendationProcess === "nein" ||
    known(a.recommendations) ||
    known(a.bookings) ||
    a.goal === "Mein Team soll Transformationsangebote empfehlen" ||
    perceived?.kind === "selfpay";
  const recommendationNeeded =
    hasOffer(a) &&
    recommendationEvidence &&
    (a.recommendationProcess !== "ja" ||
      a.recommendations === null ||
      a.bookings === null ||
      a.recommendations === 0 ||
      (a.recommendations > 0 && a.bookings === 0));
  const rec = recommendationNeeded ? recommendationPath(a) : null;
  const resp = needsResponsibility(a) ? responsibilityPath(a) : null;
  const online =
    !hasOffer(a) ||
    a.goal === "Kostenoptimierte Online-Umsätze aufbauen" ||
    (annualRecruiting(a) && perceived?.kind === "online")
      ? onlinePath(a)
      : null;
  const critical = contradictions(a);
  if (questions.length)
    return {
      primary: capacityPath(a, questions),
      secondary: rec ?? resp ?? online,
      critical,
    };
  if (solo(a) && a.goal === "Mein Team soll Transformationsangebote empfehlen")
    critical.push(
      "Du beschreibst eine Solo-Praxis, möchtest aber Empfehlungen durch dein Team. Kläre, wer tatsächlich beteiligt ist; bis dahin einen eigenen Ablauf statt ein angestelltes Team voraussetzen."
    );
  const recruiting =
    recruitReady &&
    !(solo(a) && a.goal === "Kostenoptimierte Online-Umsätze aufbauen")
      ? recruitingPath(a)
      : null;
  let order: (Path | null)[];
  if (recruiting)
    order = [recruiting, rec, resp, online]; // confirmed treatment shortage is the capacity prerequisite
  else if (annualRecruiting(a) && perceived?.kind === "online")
    order = [rec, online, resp];
  else if (
    annualRecruiting(a) &&
    perceived &&
    ["patients", "treatment", "time", "structure", "staff", "unknown"].includes(
      perceived.kind
    )
  )
    order = [resp, rec, measurementPath(a), online];
  else if (a.goal === "Kostenoptimierte Online-Umsätze aufbauen")
    order = [rec, online, resp];
  else if (a.goal === "Mein Team soll Transformationsangebote empfehlen")
    order = [rec, online, resp];
  else if (
    a.goal === "Patientenfreier Freitag und weniger Organisationsaufgaben"
  )
    order = [resp, rec, online];
  else order = [rec, resp, online]; // broad profit/time goal: existing offer, responsibility, new offer
  const paths = order.filter((path): path is Path => path !== null);
  const primary = paths[0] ?? measurementPath(a);
  return { primary, secondary: paths[1] ?? null, critical };
}

function economicOrientation(a: GrowthAnswers): GrowthPlan["economics"] {
  const average = a.financialPeriod === "3-month-average";
  const context = [
    known(a.revenue)
      ? `Dein angegebener ${average ? "durchschnittlicher Monatsumsatz der letzten drei Monate" : "Monatsumsatz"}: ${amount(a.revenue)} (kein Gewinn).`
      : `${average ? "Durchschnittlicher Monatsumsatz der letzten drei Monate" : "Monatsumsatz"} ist unbekannt; keine Umsatzgröße angenommen.`,
    known(a.gkvPercent)
      ? `Angegebener GKV-Anteil: ${number(a.gkvPercent)} %.`
      : "GKV-Anteil ist unbekannt; keine Kassenabhängigkeit beziffert.",
    known(a.profit)
      ? `Angegebenes ${average ? "durchschnittliches monatliches Betriebsergebnis der letzten drei Monate" : "monatliches Betriebsergebnis"}: ${amount(a.profit)}; nicht mit Privatentnahme gleichsetzen.`
      : "Betriebsergebnis ist unbekannt und wird nicht geschätzt.",
    `Zahlenqualität: ${a.numbersQuality === "tatsaechlich" ? "als tatsächliche Zahlen angegeben, nicht extern geprüft" : a.numbersQuality === "geschaetzt" ? "geschätzt; vor Umsetzung mit Buchhaltung prüfen" : a.numbersQuality === "schwankend" ? "schwankend; einzelne Monate können vom angegebenen Monatswert abweichen. Vor Umsetzung Schwankungen, Kosten und Liquidität mit der Buchhaltung prüfen; keine stabile Ertragslage daraus ableiten" : "unbekannt; Angaben vor Umsetzung prüfen"}.`,
  ].join(" ");
  const costs =
    "Kosten je Verkauf müssen Lieferung/Betreuung, Lizenzen, Zahlungsabwicklung, Werbung und Provisionen umfassen, soweit sie zusätzlich anfallen. Zusätzliche Fixkosten sind noch abzuziehen, bevor daraus zusätzlicher Gewinn wird.";
  const agency = known(a.agencySpend)
    ? ` Agenturkosten laut Angabe: ${amount(a.agencySpend)} monatlich${a.agencyTypes.length ? ` für ${a.agencyTypes.map(agencyTypeText).join(", ")}` : "; Leistungsarten noch zuordnen"}. Keine automatische Einsparung annehmen: Leistungsumfang, Kündigungsfristen und Ersatzaufwand zuerst prüfen und Kosten nicht doppelt zählen.`
    : " Agenturkosten sind unbekannt: Rechnungen nach Marketing, Website, Mitarbeiter- und Therapeutengewinnung, SEO und sonstigen Leistungen zuordnen.";
  const issues = contradictions(a);
  const missing: string[] = [];
  if (!hasOffer(a)) missing.push("ein tatsächlich nutzbares Angebot");
  if (a.offers.includes("Noch nichts") && hasOffer(a))
    missing.push("eine widerspruchsfreie Angebotsangabe");
  if (!known(a.price)) missing.push("Nettoverkaufspreis");
  if (!known(a.additionalCosts))
    missing.push("zusätzliche Nettokosten je Verkauf");
  if (a.valueBasis !== "netto")
    missing.push(
      a.valueBasis === "brutto"
        ? "geprüfte Umrechnung beider Bruttowerte auf dieselbe Nettobasis (keine pauschale Umsatzsteuerannahme)"
        : "bestätigte gleiche Nettobasis für Preis und Kosten"
    );
  if (missing.length)
    return {
      contributionPerSale: null,
      requiredSales: null,
      text: `${context} Messaufgabe statt Potenzialversprechen: Erfasse ${missing.join(", ")} für ein Angebot. ${costs} Verkäufe: ${countText(a.sales)}; Betreuungskapazität: ${countText(a.capacity)}. ${a.sales === null ? "Unbekannte Verkäufe sind nicht 0." : "Tatsächliche Verkäufe gelten für die Praxis, nicht je FTE."}${agency}`,
    };
  const priceCents = Math.round(a.price! * 100);
  const costCents = Math.round(a.additionalCosts! * 100);
  const contributionCents = priceCents - costCents;
  if (contributionCents <= 0)
    return {
      contributionPerSale: null,
      requiredSales: null,
      text: `${context} Bei ${amount(a.price!)} Nettopreis und ${amount(a.additionalCosts!)} zusätzlichen Nettokosten ist der Preis-Kosten-Abstand ${contributionCents === 0 ? "0 €" : "negativ"}. Kein positiver Deckungsbeitrag: keine Verkaufszahl für dein Gewinnziel berechnen und nicht hochskalieren. Preis, Umfang und tatsächliche Betreuungskosten zuerst prüfen. ${costs}${agency}`,
    };
  const contribution = contributionCents / 100;
  // Monetary values are rounded to cents before division; counts round up, not to nearest.
  const required = known(a.targetExtraProfit)
    ? Math.ceil(Math.round(a.targetExtraProfit * 100) / contributionCents)
    : null;
  const target =
    required === null
      ? "Du hast keinen zusätzlichen Zielgewinn angegeben: keine Ziel-Verkaufszahl und insbesondere kein pauschales 1.000-€-Ziel angenommen."
      : `Für dein Ziel von ${amount(a.targetExtraProfit!)} zusätzlichem Monatsgewinn wären rechnerisch mindestens ${number(required)} zusätzliche Verkäufe nötig, wenn keine weiteren zusätzlichen Fixkosten anfielen: Zielbetrag ÷ Deckungsbeitrag, auf ganze Verkäufe aufgerundet. Das ist eine Untergrenze, keine Gewinnzusage.`;
  const current = known(a.sales)
    ? `Deine ${number(a.sales)} tatsächlichen Monatsverkäufe entsprechen rechnerisch ${amount((a.sales * contributionCents) / 100)} Deckungsbeitrag vor zusätzlichen Fixkosten; das ist der Praxis-Gesamtwert und wird nicht mit FTE multipliziert.`
    : "Tatsächliche Verkäufe sind unbekannt: kein laufender Deckungsbeitrag aus angenommenen Verkäufen.";
  let capacity =
    "Betreuungskapazität unbekannt: freie Plätze und Minuten vor zusätzlichen Buchungen messen.";
  if (known(a.capacity)) {
    capacity = `Angegebene Betreuungskapazität: ${number(a.capacity)} Plätze; zuerst klären, ob dies gesamte Monatsplätze oder freie zusätzliche Plätze sind.`;
    if (a.capacity === 0)
      capacity +=
        " Bei 0 bestätigter Kapazität keine zusätzlichen Buchungen starten.";
    if (required !== null && required > a.capacity)
      capacity +=
        " Bereits die rechnerische Zusatz-Verkaufszahl liegt über dieser Angabe: Ziel/Zeitraum oder Betreuung prüfen, nicht einfach mehr verkaufen.";
  }
  return {
    contributionPerSale: contribution,
    requiredSales: required,
    text: `${context} Orientierungsszenario: ${amount(priceCents / 100)} Nettopreis − ${amount(costCents / 100)} zusätzliche Nettokosten = ${amount(contribution)} Deckungsbeitrag je Verkauf. ${target} ${current} ${costs} ${capacity}${issues.length ? " Widersprüchliche Angaben müssen vor Nutzung dieser Rechnung geklärt werden; das Szenario ist keine Freigabe." : ""}${agency}`,
  };
}

function goalText(a: GrowthAnswers): string {
  const targetGoal = text(a.targetGoal ?? "", 1600);
  const wish = targetGoal
    ? `Dein gewünschtes Ziel in 6 Monaten: „${targetGoal}“. Das ist dein Wunsch, keine Prognose oder Garantie. Erreichbarkeit, Kapazität und passende Messgrößen müssen erst geprüft werden; aus dem Freitext werden keine numerischen Zielwerte abgeleitet. `
    : "";
  const targets = [
    known(a.targetExtraProfit)
      ? `${amount(a.targetExtraProfit)} zusätzlicher monatlicher Gewinn als dein Ziel, nicht als Prognose`
      : null,
    known(a.targetTreatmentHours)
      ? `eigene Behandlung auf ${number(a.targetTreatmentHours)} Stunden pro Woche`
      : null,
    known(a.targetNewFte)
      ? `${number(a.targetNewFte)} neue Therapeuten-FTE als gewünschter Zielwert, nicht als bestätigter Bedarf`
      : null,
  ].filter(Boolean);
  const sites = known(a.sites)
    ? `${number(a.sites)} Standort${a.sites === 1 ? "" : "e"}`
    : "Standortzahl unbekannt";
  return `Für ${text(a.practiceName) || "deine Praxis"} in ${text(a.location) || "deiner Region"} steht „${a.goal}“ zuerst. Ausgangslage: ${a.teamSize}, ${sites}, ${countText(a.therapistFte)} angestellte Therapeuten-FTE, ${countText(a.openFte)} offene FTE, ${countText(a.ownerTreatmentHours)} eigene Behandlungsstunden und ${countText(a.ownerWorkHours)} gesamte Arbeitsstunden pro Woche. ${strategyText(a)} ${wish}${targets.length ? `Dein Zielbild: ${targets.join("; ")}.` : "Noch ohne Zielzahl: zuerst einen überprüfbaren Fortschritt im gewählten Bereich festlegen."} ${targetGoal ? "Die vier Wochen dienen dem Starttest, nicht einer Ergebnisfrist für deinen Sechs-Monats-Wunsch." : text(a.targetPeriod) ? `Dein gewünschter Zeitraum: „${text(a.targetPeriod)}“.` : "Zielzeitraum noch offen; die vier Wochen dienen dem Starttest, nicht einer Ergebnisfrist."} Wachstum bedeutet nicht automatisch mehr Patienten oder Mitarbeiter; eigene Behandlung erst bei tatsächlicher Tragfähigkeit reduzieren.`;
}

function evidenceText(analysis: WebsiteAnalysis | null): string {
  if (!analysis)
    return "Die Websiteanalyse liegt nicht vor; Website-Sichtbarkeit und öffentliche Entscheiderangaben sind nicht geprüft. Google-Rankings und KI-Sichtbarkeit wurden durch diese Engine nicht gemessen.";
  const facts = analysis.facts
    .slice(0, 2)
    .map(
      f =>
        `Öffentliche Websiteangabe „${text(f.label, 90)}: ${text(f.value, 140)}“${text(f.source) ? ` (Quelle: ${text(f.source)})` : " (Quelle fehlt; nicht als Beleg verwenden)"}`
    )
    .join(". ");
  const team = known(analysis.teamObserved)
    ? `Die Website zeigt ${number(analysis.teamObserved)} beobachtete Personen, keine verifizierten aktuellen Therapeuten-FTE; eine datierte Teamseite überschreibt deine Selbstauskunft nicht.`
    : "Keine aktuelle Therapeuten-FTE aus der Website ableitbar.";
  const r = analysis.reviews;
  const reviews =
    r && text(r.source) && (known(r.count) || known(r.average))
      ? `Sichtbare Bewertungsangabe (${r.origin}, Quelle: ${text(r.source)}): ${known(r.count) ? `${number(r.count)} Bewertungen` : "Anzahl unbekannt"}, ${known(r.average) ? `${number(r.average)} Durchschnitt` : "Durchschnitt unbekannt"}; keine unabhängig bestätigte Aktualität.`
      : "Bewertungszahl und Durchschnitt sind hier nicht hinreichend belegt.";
  return `${facts ? `${facts}. ` : ""}${team} ${reviews} Websiteangaben sind Hinweise, keine wirtschaftlichen Nachweise. Google-Rankings und KI-Sichtbarkeit wurden durch diese Engine nicht gemessen; der Crawl allein misst sie nicht.`;
}

function decisionInvite(
  a: GrowthAnswers,
  analysis: WebsiteAnalysis | null
): string {
  const names = Array.from(
    new Set(
      (analysis?.decisionMakers ?? []).map(n => text(n, 120)).filter(Boolean)
    )
  ).sort((x, y) => x.localeCompare(y, "de"));
  const others = text(a.coDecisionMakers, 360);
  const notOwner = a.role !== "inhaber";
  const multiple =
    names.length > 1 || Boolean(others) || a.role === "mitinhaber";
  if (notOwner || multiple)
    return `Wenn du deinen Plan freiwillig in der kostenlosen Praxisanalyse besprechen möchtest, lade ${names.length ? `die öffentlich genannten Entscheider ${names.join(" und ")}` : "die zuständigen Inhaber bzw. die Geschäftsführung"}${others ? ` sowie deine genannten Mitentscheider „${others}“` : ""} ausdrücklich dazu ein. ${notOwner ? "Du musst Entscheidungen zu Arbeitsplatz, Budget und Verantwortung nicht allein vertreten; die Entscheidungsbefugnis zuerst bestätigen." : "Stimmt Ziele, Budget und Verantwortungen gemeinsam ab."} Öffentliche Namen belegen keine aktuelle Rolle; bitte Zuständigkeit vor der Einladung bestätigen. Keine automatische Buchung oder Kontaktaufnahme.`;
  return "Du kannst selbst entscheiden, ob du den Starttest allein umsetzt oder freiwillig eine kostenlose Praxisanalyse buchst. Falls weitere Personen Budget oder Verantwortung mitentscheiden, lade sie dazu ein; eine Buchung oder Kontaktaufnahme erfolgt nicht automatisch.";
}

function timeLever(a: GrowthAnswers): Lever {
  if (known(a.strategicHours))
    return lever(
      "Strategische Zeitgrenze und nächsten Schritt klären",
      `${strategyText(a)} Bei 0 Stunden bleibt der Startplan zeitlich offen: keine zusätzliche Aufgabe, kein 20-Minuten-Termin und keine Abend-/Wochenendarbeit werden angesetzt. Halte erst bei einer späteren tatsächlichen Zeitänderung innerhalb des regulären Arbeitstags fest, welcher kleine fachliche Teilpunkt möglich ist. Bis dahin bleiben fachliche Schritte Entwürfe, nicht freigegebene Umsetzung.`,
      ownerRole(a),
      "0 angesetzte strategische Minuten; Zeitänderung offen oder später ausdrücklich bestätigt"
    );
  return lever(
    "Einen kleinen Entwicklungsblock schützen",
    `Reserviere zunächst 20 Minuten pro Woche innerhalb deiner regulären Arbeitszeit, nicht zusätzlich am Abend oder Wochenende. Wähle einen konkreten Termin und einen entfallenden oder vereinfachten Organisationsschritt. ${text(a.delegatedOwner) ? `Prüfe mit „${text(a.delegatedOwner)}“, welcher Schritt tatsächlich übernommen werden kann.` : solo(a) ? "Als Solo-Praxis bündelst oder vereinfachst du zuerst eine Aufgabe; keine vorhandene Unterstützung erfinden." : "Falls eine geeignete vorhandene Person Zeit hat, vereinbare eine klar begrenzte Aufgabe; ohne Vereinbarung bleibt sie bei dir."} Wenn der Block nicht freigegeben werden kann, bleibt er die Klärungsaufgabe; danach erst den fachlichen Hebel beginnen.`,
    ownerRole(a),
    "Ein fester 20-Minuten-Termin mit realistisch entfallendem Aufwand; tatsächlich genutzt oder offen begründet"
  );
}

/** Four path-specific microtasks, each further bounded by the weekly time budget. */
function weeklyTasks(
  a: GrowthAnswers,
  path: Path
): [string, string, string, string] {
  if (path.id === "capacity-clarification")
    return [
      "Führe eine Strichliste freier Terminfenster und nicht bedienbarer Anfragen; notiere die offene Raum-/Arbeitsplatz-/Einarbeitungsfrage.",
      "Bestätige zuerst den nutzbaren Raum und prüfe eine Arbeitsplatz-Kostenposition mit Lohnbüro oder Buchhaltung; benenne die Einarbeitungsverantwortung mit verfügbarer Zeit.",
      "Vergleiche die dokumentierte Nachfrage mit der geplanten Wochenstunden-Kapazität. Fehlt eine Freigabe, keine Bewerberkampagne starten, sondern genau diese Voraussetzung weiter klären.",
      "Dokumentiere eine Freigabe oder einen Stopp: Mitarbeiter- und Therapeutengewinnung nur bei bestätigtem Bedarf und allen drei Voraussetzungen. Lege sonst einen konkreten nächsten Kapazitäts-/Organisationsschritt fest.",
    ];
  if (path.id === "recruiting-visibility")
    return [
      `Notiere ein tatsächliches Wechselmotiv und einen Standortvergleich für ${text(a.location) || "deine Region"}; entwirf ein belegbares No-Competition-Highlight.`,
      "Lass das No-Competition-Highlight gegen den tatsächlichen Arbeitsalltag prüfen. Formuliere daraus den ersten Absatz einer psychologisch verkaufsoptimierten Stellenanzeige.",
      "Teste den mobilen Bewerbungsweg und einen eigenen Sichtbarkeitskanal. Erfasse erhaltene Bewerbungen samt Quelle einschließlich Empfehlungen und prüfe Passung separat; Kontakt- und Einarbeitungsverantwortung vor Veröffentlichung bestätigen.",
      "Werte Bewerbersichtbarkeit, erhaltene Eingänge und Kontaktstatus aus; eine Quelle allein belegt keine Passung. Passe eine Botschaft an oder halte sie bei. Bezahlte Reichweite erst nach funktionierendem Fundament prüfen.",
    ];
  if (path.id === "recruiting-contact")
    return [
      "Prüfe einen vorhandenen Bewerbungseingang mit Quelle, Eingangszeit, fachlichen Kriterien, Kontaktversuch und aktuellem Status; vereinbare Ansprechpartner und Vertretung.",
      "Prüfe aktuelles Interesse bei einem vorhandenen Bewerbungseingang im regulären Arbeitstag mit persönlichem Rückrufangebot und zwei Terminoptionen; notiere die tatsächliche Rückmeldezeit, ohne Passung vorwegzunehmen.",
      "Übe den Erstgesprächsleitfaden zu Wechselmotiv, fachlicher Passung und Erwartungen intern; führe ein vereinbartes Gespräch nur bei Verfügbarkeit durch.",
      "Vergleiche Kontakte und vereinbarte Gespräche derselben Eingänge. Halte einen nächsten Schritt je Bewerbung sowie die Einarbeitungszuständigkeit fest.",
    ];
  if (path.id === "recruiting-fit")
    return [
      "Werte ein vorhandenes Gespräch nach Wechselmotiv, gegenseitiger Passung und bekanntem Entscheidungshindernis aus; unbekannte Absagegründe bleiben offen.",
      "Prüfe die wichtigste offene Rückfrage gegen tatsächlichen Arbeitsalltag und No-Competition-Highlight; Gehaltsoptimierung nur mit dem Lohnbüro kalkulieren.",
      "Teste den überarbeiteten Gesprächsleitfaden intern. Bei einem vereinbarten Gespräch Erwartungen und nächste Schritte abgleichen, keine Einstellung aus Personalnot.",
      "Dokumentiere Passung, geklärte Rückfragen und nächsten Kontakt; Einarbeitungsplan bei Interesse vorbereiten. Nicht aus einer Vier-Wochen-Zahl einen sicheren Absagegrund behaupten.",
    ];
  if (path.id === "recruiting-measurement")
    return [
      `Rekonstruiere einen Bewerbungseingang ${recruitingPeriodText(a)} mit Quelle einschließlich Empfehlungen und Status. Trenne Eingangsdatum von Gesprächs-/Einstellungsdatum und markiere unbekannte Stufen.`,
      "Ergänze die übrigen verfügbaren Eingänge und prüfe einen mobilen Kontaktweg sowie das belegbare No-Competition-Highlight.",
      "Teste die vereinbarte Kontaktzuständigkeit an einem internen Musterfall; neue erhaltene Eingänge nur im bestätigten Zeit-/Verantwortungsrahmen bearbeiten und Passung separat prüfen.",
      "Vergleiche dieselbe Bewerberkohorte und wähle anhand belegter Stufen genau einen Verlustpunkt oder eine weitere Messaufgabe, nicht pauschal mehr Anzeigenbudget.",
    ];
  if (path.id.startsWith("recommendation") || path.id === "offer-clarity")
    return [
      path.id === "offer-clarity"
        ? `Notiere für ${offerLabel(a)} eine bekannte Buchungsrückfrage und erkläre Zielgruppe, Transformation, Umfang und nächsten Schritt in wenigen Sätzen.`
        : `Beginne für ${offerLabel(a)} eine Liste der Empfehlungen und Buchungen; formuliere einen konkreten fachlichen Bedarf und ein Ausschlusskriterium.`,
      `${solo(a) ? "Übe selbst" : "Übe mit einer freiwilligen vorhandenen Pilotperson"} einen Gesprächsablauf zu Bedarf, Transformationsangebot und freiwilligem Buchungsschritt; kläre eine Rückfrage ohne Verkaufsdruck.`,
      "Teste den Ablauf intern oder bei einer fachlich passenden freiwilligen Empfehlung nur mit bestätigter Betreuungskapazität und positiver Kostenprüfung. Zähle Empfehlungen, Buchungen, Rückfragen und Betreuungsminuten.",
      "Werte Empfehlungen, Buchungen und tatsächlichen Aufwand aus. Ändere genau einen Bedarfspunkt oder Erklärungsschritt; erst nach fachlicher und wirtschaftlicher Freigabe einen weiteren Pilotdurchlauf planen.",
    ];
  if (path.id.startsWith("online"))
    return [
      "Skizziere eine geeignete Zielgruppe, eine angestrebte Transformation ohne Heilversprechen und einen digitalen Informations-/Betreuungsbaustein aus deiner Kompetenz.",
      "Prüfe eine Lizenz-/Nutzungsrechtsfrage und die Preis-/Kostenliste auf gleiche Nettobasis. Notiere verfügbare Betreuungsminuten, zusätzliche Fixkosten und eine bestätigte Pilot-Obergrenze.",
      "Teste Angebotsverständlichkeit und Buchungsweg intern mit einer freiwilligen Testperson. Zusätzliche Buchungen nur bei fachlicher Freigabe, positiver Kostenprüfung und freier Betreuungskapazität.",
      "Vergleiche tatsächliche Buchungen, Rückfragen, Betreuungsminuten und Kosten. Entscheide über einen weiteren kleinen Pilot oder Anpassung; keine automatische Produkteinführung oder Einstellung.",
    ];
  if (path.id === "responsibility")
    return [
      `${a.financialPeriod === "3-month-average" ? "Wähle genau eine der genannten Alltagsaufgaben und kläre zuerst ihre tatsächliche Verantwortung. " : ""}Notiere für „${text(a.recurringTask)}“ Auslöser, Ergebnis und einen wesentlichen Arbeitsschritt; miss beim nächsten regulären Durchlauf deine Beteiligung.`,
      `${solo(a) ? "Vereinfache einen Schritt oder bündele die Aufgabe; keine Unterstützung erfinden." : "Vereinbare mit einer geeigneten vorhandenen Person Zeit, Ergebnis und Entscheidungsgrenze; ohne freie Kapazität zuerst vereinfachen."}`,
      "Teste einen regulären Durchlauf mit dem kurzen Standard. Notiere notwendige Rückfragen und deine tatsächlichen Beteiligungsminuten; Delegation nur nach ausdrücklicher Vereinbarung.",
      `Passe den Standard anhand der Rückfragen an. ${known(a.strategicHours) ? "Bleibe innerhalb der angegebenen aktuellen strategischen Wochenzeit; zusätzliche freie Zeit ist nicht belegt." : "Reserviere tatsächlich frei werdende Zeit für Praxisentwicklung;"} Einen patientenfreien Freitag erst bei tragfähiger Vertretung und Ertrag planen.`,
    ];
  return [
    "Notiere an regulären Praxistagen Behandlung, Organisation und Entwicklung; wähle eine wiederkehrende Aufgabe und notiere ihre tatsächliche Verantwortung.",
    "Ergänze freie Terminfenster, nicht bedienbare Nachfrage und angestellte/offene Wochenstunden getrennt; unbekannte Monatszahlen gezielt bei der Buchhaltung nachschlagen.",
    "Entwirf anhand der Messwerte einen internen Test für Angebot oder eine konkrete Organisationsaufgabe; keine neue Maßnahme ohne bestätigte Zuständigkeit.",
    "Wähle genau einen nächsten fachlichen Test mit Verantwortung, Messgröße und regulärem Zeitfenster; weitere Baustellen nicht gleichzeitig beginnen.",
  ];
}

/** Each week uses one bounded microtask, rather than scheduling all three levers at once. */
function startWeeks(
  a: GrowthAnswers,
  levers: [Lever, Lever, Lever],
  clarify: boolean,
  path: Path
): GrowthPlan["weeks"] {
  if (known(a.strategicHours) && a.strategicHours === 0)
    return [1, 2, 3, 4].map(week => ({
      week,
      action: `Aktuell 0 Stunden strategische Praxisentwicklung pro Woche: 0 Minuten für diesen Startplan angesetzt. „${levers[0].title}“ bleibt eine offene Aufgabe, kein terminierter Arbeitsblock. Ohne später ausdrücklich bestätigte tatsächliche Zeitänderung werden weder fachliche Tests noch weitere Aufgaben eingeplant. Keine Zusatzstunden und keine Abend-/Wochenendarbeit annehmen. ${onboardingPending(a) && path.id.startsWith("recruiting") ? "Die Einarbeitungsverantwortung bleibt vor Mitarbeitergewinnung festzulegen, nicht bestätigt." : "Vorhandene funktionierende Abläufe erhalten."}`,
      metric:
        "0 geplante strategische Minuten; tatsächliche Zeitänderung und Voraussetzungen weiterhin offen oder später ausdrücklich bestätigt",
    }));
  const exact = known(a.strategicHours);
  const small =
    exact ||
    a.developmentTime === "keine" ||
    a.developmentTime === "unter-1" ||
    a.developmentTime === "unklar";
  const tasks = weeklyTasks(a, path);
  const preparationFirst =
    (!exact &&
      (a.developmentTime === "keine" || a.developmentTime === "unklar")) ||
    levers[0].title === "Widersprüche und Voraussetzungen klären";
  const time = exact
    ? `Höchstens ein ${preciseNumber(strategicBlockMinutes(a))}-Minuten-Block innerhalb deiner aktuell ${preciseNumber(a.strategicHours!)} strategischen Wochenstunden, keine zusätzliche Zeit angenommen`
    : a.developmentTime === "keine"
      ? "Nach Freigabe höchstens ein 20-Minuten-Block"
      : a.developmentTime === "unklar"
        ? "Zeitbudget zuerst bestätigen; vorläufig ein 20-Minuten-Block"
        : a.developmentTime === "unter-1"
          ? "Ein 20-Minuten-Block; unter einer Stunde bleiben"
          : a.developmentTime === "1-2"
            ? "Ein 60-Minuten-Block innerhalb deiner 1–2 Stunden"
            : a.developmentTime === "3-4"
              ? "Zwei 60-Minuten-Blöcke innerhalb deiner 3–4 Stunden"
              : "Zwei 90-Minuten-Blöcke; keine Pflicht, mehr als vier Stunden auszuschöpfen";
  const constraint = a.constraints.length
    ? ` Deine Umsetzungsgrenzen gelten: ${a.constraints.map(c => `„${text(c, 180)}“`).join(", ")}.`
    : "";
  const pendingOnboarding =
    onboardingPending(a) && path.id.startsWith("recruiting");
  const limited = `${time}, nur im regulären Arbeitstag; keine zusätzlichen Behandlungsstunden oder Abend-/Wochenendaufgaben.${constraint}${pendingOnboarding ? " Ohne ausdrücklich bestätigte Einarbeitungsverantwortung mit Zeit keine Freigabe oder Veröffentlichung; nur interne Vorbereitung." : ""}`;
  const scope = small
    ? "Nur einen Teilpunkt im genannten Zeitblock bearbeiten; offene Teile verschieben, nicht zusätzlich arbeiten."
    : "Nur den genannten Starttest, keine vollständige Umsetzung aller Hebel gleichzeitig.";
  return [
    {
      week: 1,
      action: `${limited} Beginne mit „${levers[0].title}“. ${preparationFirst ? `Notiere die eine entscheidende offene Angabe und bestätige Zuständigkeit sowie ${exact ? "die Nutzung innerhalb der angegebenen aktuellen strategischen Wochenzeit" : "einen realistisch freien Entwicklungsblock"}; in dieser Woche noch keinen zusätzlichen fachlichen Pilot starten.` : pendingOnboarding ? `${onboardingTask} Offene Teile der fachlichen Vorbereitung auf spätere Wochen verschieben.` : tasks[0]} ${scope} ${clarify ? "Offene Voraussetzungen schriftlich markieren, keine Kampagne oder zusätzlichen Buchungen freigeben." : "Vorhandene funktionierende Abläufe erhalten."}`,
      metric: `${preparationFirst ? "Ein bestätigter Prüfpunkt und Zeitblock oder dokumentierter offener Punkt" : path.levers[0].metric}; tatsächliche Entwicklungsminuten`,
    },
    {
      week: 2,
      action: `${limited} ${preparationFirst || clarify ? "Zuerst den offenen Klärungs-/Zeitpunkt bestätigen; ohne Freigabe weiter klären. Danach nur einen fachlichen Teilpunkt: " : ""}${tasks[preparationFirst ? 0 : 1]} ${scope}`,
      metric: `${path.levers[preparationFirst ? 0 : 1].metric}; offene Voraussetzung und tatsächlicher Zeitaufwand`,
    },
    {
      week: 3,
      action: `${limited} ${tasks[preparationFirst ? 1 : 2]} ${scope} Ohne bestätigte Voraussetzung bleibt es beim internen Test; bei 0 freier Kapazität oder nicht positivem Preis-Kosten-Abstand keine zusätzlichen Buchungen.`,
      metric: `${path.levers[1].metric}; ein dokumentierter Test/Entwurf oder Stoppgrund, tatsächliche Minuten`,
    },
    {
      week: 4,
      action: `${limited} ${tasks[3]} ${scope} ${small ? "Diese Woche nur auswerten und entscheiden, keine zusätzliche Umsetzung." : "Nur bei tragfähigen Kosten, Kapazität und Zuständigkeit einen nächsten kleinen Schritt terminieren."} Ein patientenfreier Freitag oder eine Einstellung ist keine zugesagte Vier-Wochen-Wirkung.`,
      metric: `${path.levers[2].metric}; eine begründete Entscheidung und genau ein nächster Termin`,
    },
  ];
}

/**
 * Pure V1 domain engine. It performs no I/O, has no clock/randomness and never calls an LLM.
 * The API boundary validates GrowthAnswers; null means unknown and is never coerced to zero.
 */
export function buildGrowthPlan(
  answers: GrowthAnswers,
  analysis: WebsiteAnalysis | null
): GrowthPlan {
  const a = answers;
  const { primary, secondary, critical } = selectPaths(a);
  const noTime = lacksDevelopmentTime(a);
  let levers: [Lever, Lever, Lever] = [...primary.levers];
  let id = primary.id;
  let title = primary.title;
  let reason = primary.reason;
  let secondReason = primary.secondReason;
  if (critical.length) {
    const clarification = lever(
      "Widersprüche und Voraussetzungen klären",
      `Prüfe zuerst: ${critical.join(" ")} Notiere pro Punkt die bestätigte Angabe, denselben Zeitraum und eine zuständige Person. Nicht betroffene Schritte dürfen als Entwurf vorbereitet werden; keine ungeprüfte Skalierung.`,
      ownerRole(a),
      "Jeder kritische Punkt bestätigt oder ausdrücklich offen; keine stillschweigende Korrektur"
    );
    levers = [
      clarification,
      noTime ? timeLever(a) : primary.levers[0],
      noTime ? primary.levers[0] : primary.levers[1],
    ];
    id = "clarification";
    title = "Entscheidungsrelevante Angaben zuerst klären";
    reason = `${critical.join(" ")} Danach folgt der fachliche Prüfbereich „${primary.title}“: ${primary.reason}`;
    secondReason = noTime
      ? known(a.strategicHours)
        ? "Hebel zwei hält die strategische Zeitfrage bei 0 Stunden offen; fachliche Entwürfe sind keine freigegebene Umsetzung und keine zusätzlich geplante Arbeitszeit."
        : "Hebel zwei schafft zunächst einen kleinen realistischen Entwicklungsblock; der erste fachliche Hebel folgt danach, nicht gleichzeitig."
      : "Hebel zwei ist der erste fachliche Entwurf, weil die Klärung vor einer Freigabe kommt; nur nicht betroffene Teile bearbeiten.";
  } else if (noTime) {
    levers = [timeLever(a), primary.levers[0], primary.levers[1]];
    id = "development-time";
    title = known(a.strategicHours)
      ? "Strategische Zeitfrage für den Startplan offen halten"
      : "Umsetzung zuerst im Kalender ermöglichen";
    reason = known(a.strategicHours)
      ? `Du nennst aktuell 0 strategische Stunden pro Woche. Das ist kein Ausschluss, aber es werden 0 Minuten für zusätzliche Aufgaben eingeplant. Die Zeitfrage bleibt bis zu einer tatsächlichen bestätigten Änderung offen. Als noch nicht freigegebener fachlicher Prüfbereich folgt „${primary.title}“: ${primary.reason}`
      : `${a.developmentTime === "keine" ? "Du hast keine Entwicklungszeit reservierbar angegeben." : "Deine reservierbare Entwicklungszeit ist unbekannt."} Das ist kein Ausschluss: zuerst einen kleinen Block innerhalb der regulären Arbeitszeit freigeben. Anschließend folgt „${primary.title}“: ${primary.reason}`;
    secondReason = known(a.strategicHours)
      ? "Hebel zwei benennt den späteren fachlichen Einstieg, ohne bei 0 Stunden bereits Zeit oder einen Termin dafür zu unterstellen."
      : "Hebel zwei ist der konkrete fachliche Einstieg, sobald der kleine Zeitblock tatsächlich frei ist; fehlende Zeit rechtfertigt weder mehr Behandlungsstunden noch den Abbruch des Plans.";
  }
  const alternatives = secondary
    ? ` Der nachrangige Prüfbereich „${secondary.title}“ bleibt wichtig, kommt aber später: ${primary.id.startsWith("capacity") || primary.id.startsWith("recruiting") ? "die Behandlungskapazität bzw. ihre Voraussetzungen sind zuerst zu prüfen" : "dein Hauptziel und der zuerst nutzbare vorhandene Ansatz entscheiden die Reihenfolge"}. Erst nach dem ersten Test neu priorisieren.`
    : "Es ist kein weiterer gleichzeitiger Hauptpfad belegt; zuerst diesen Test auswerten.";
  reason += ` ${secondReason}${alternatives} ${perceivedBottleneckText(a)} ${strategyText(a)} ${known(a.strategicHours) && a.strategicHours > 0 ? `Der Startplan nutzt konservativ höchstens ${preciseNumber(strategicBlockMinutes(a))} Minuten dieser vorhandenen Zeit je Woche; keine zusätzliche Reservierung vorausgesetzt.` : ""} ${evidenceText(analysis)}`;
  const economics = economicOrientation(a);
  const defer = [...primary.defer];
  if (secondary)
    defer.push(
      `„${secondary.title}“ nicht gleichzeitig ausrollen; nach dem ersten Test erneut priorisieren.`
    );
  if (critical.length || primary.id === "capacity-clarification")
    defer.push(
      "Keine Skalierung, Einstellungen oder neuen Buchungszusagen auf ungeklärten kritischen Angaben aufbauen."
    );
  if (noTime)
    defer.push(
      known(a.strategicHours)
        ? "Bei aktuell 0 strategischen Stunden keine zusätzlichen Aufgaben oder Arbeitsblöcke ansetzen; Zeitfrage bis zu einer tatsächlichen bestätigten Änderung offen lassen."
        : "Kein großes Parallelprojekt, bevor der kleine Entwicklungsblock tatsächlich reserviert ist."
    );
  if (primary.id.startsWith("recruiting") && onboardingPending(a))
    defer.push(
      "Keine Freigabe oder Veröffentlichung zur Mitarbeitergewinnung, solange verantwortliche Person, Vertretung und tatsächlich verfügbare Einarbeitungszeit nicht ausdrücklich bestätigt sind. Die offene Aufgabe ist keine bereits bestätigte Voraussetzung."
    );
  if (known(a.capacity) && a.capacity === 0)
    defer.push(
      "Bei 0 Betreuungskapazität keine zusätzlichen Verkäufe zusagen; zuerst Betreuung und Leistungsumfang prüfen."
    );
  if (
    known(a.price) &&
    known(a.additionalCosts) &&
    a.valueBasis === "netto" &&
    Math.round(a.price * 100) <= Math.round(a.additionalCosts * 100)
  )
    defer.push(
      "Das Angebot nicht hochskalieren, solange Preis minus zusätzliche Kosten keinen positiven Deckungsbeitrag ergibt."
    );
  if (text(a.failedAttempts))
    defer.push(
      `Dein genannter Fehlversuch „${text(a.failedAttempts, 320)}“ ist ein Prüfhinweis: Maßnahme, Kosten und Verlustpunkt erst auswerten, nicht dieselbe Maßnahme ungeprüft wiederholen.`
    );
  if (
    a.agencyTypes.includes("Recruiting") ||
    a.agencyTypes.includes("Mitarbeiter- und Therapeutengewinnung") ||
    (known(a.agencySpend) && a.agencySpend > 0) ||
    a.ownSystem !== "ja"
  )
    defer.push(
      "Agenturleistungen nicht automatisch kündigen oder als sichere Einsparung behandeln: erst eigenen Ablauf, Leistung, Zugänge, Kündigungsfristen und Ersatzaufwand klären; Mitarbeiter- und Therapeutengewinnung zuerst als eigenes Therapeuten-System aufsetzen."
    );
  if (a.constraints.length)
    defer.push(
      `Deine Grenzen gelten für alle Schritte: ${a.constraints.map(c => `„${text(c, 180)}“`).join(", ")}. Keine aggressive Ansprache; keine pauschale Empfehlung an alle Patienten.`
    );
  const offer =
    primary.offer === "online"
      ? `${OFFER_NAMES.online}: mögliche Zuordnung für kostenoptimierte Online-Umsätze; fachliche Eignung, Inhalte, Kosten und Umfang erst im Gespräch prüfen.`
      : primary.offer === "team"
        ? `${OFFER_NAMES.team}: mögliche Zuordnung für einen bedarfsgerechten Empfehlungsablauf im bestehenden Team; keine Einstellungsleistung daraus ableiten.`
        : `${OFFER_NAMES.exchange}: möglicher unternehmerischer Austausch mit Praxisinhabern zu Verantwortung und eigenem Therapeuten-System; keine bestimmte Umsetzung oder Einstellung zugesagt.`;
  const nextStep = `Beginne mit „${levers[0].title}“ und der genannten Messgröße; wer zuständig ist, muss die Aufgabe ausdrücklich übernehmen. ${secondary ? `Nach dem ersten Test „${secondary.title}“ neu prüfen. ` : "Nach dem ersten Test genau einen Folgeschritt entscheiden. "}Wenn du Unterstützung möchtest: Jetzt kostenlose Praxisanalyse buchen. Dort prüfen wir gemeinsam den Engpass und eine passende Zusammenarbeit, ohne vorab Preis oder Ergebnis zu versprechen. ${OFFER_NAMES.local}; nicht als heute verfügbare Leistung eingeplant.`;
  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    goal: goalText(a),
    bottleneck: { id, title, reason },
    economics,
    levers,
    weeks: startWeeks(
      a,
      levers,
      critical.length > 0 || primary.id === "capacity-clarification",
      primary
    ),
    defer: Array.from(new Set(defer)),
    offer,
    nextStep,
    decisionInvite: decisionInvite(a, analysis),
  };
}
