import { useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CircleHelp,
  Compass,
  ListChecks,
  ShieldCheck,
  Target,
  Users,
  Waypoints,
} from "lucide-react";
import { SEO } from "@/components/SEO";
import { SEO_CONFIG } from "@/lib/seo-config";
import { ASSETS } from "@/lib/site";
import { usePageView } from "@/hooks/usePageView";
import { captureGrowthTracking } from "@/lib/wachstumsplan";
import {
  GrowthCheck,
  GrowthProof,
  WachstumsplanLayout,
  growthPrimary,
  growthSecondary,
} from "@/components/WachstumsplanLayout";

const OUTPUTS = [
  {
    icon: Target,
    title: "Dein Zielbild",
    text: "Was sich für dich verändern soll. Mit deiner Ausgangslage und deinem eigenen Zielzeitraum.",
  },
  {
    icon: Compass,
    title: "Dein erster Engpass",
    text: "Eine begründete Arbeitshypothese: Wo du zuerst ansetzen solltest und warum.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Wirtschaftliche Orientierung",
    text: "Ein nachvollziehbares Szenario aus deinen Zahlen. Oder die Messaufgabe, die dir noch Klarheit verschafft.",
  },
  {
    icon: ListChecks,
    title: "Drei priorisierte Hebel",
    text: "Konkrete Aufgaben mit einer vorgeschlagenen Zuständigkeit und einer passenden Messgröße.",
  },
  {
    icon: CalendarDays,
    title: "Dein 30-Tage-Startplan",
    text: "Vier Wochen mit nächsten Schritten, die zu deiner verfügbaren Entwicklungszeit passen.",
  },
  {
    icon: Waypoints,
    title: "Deine Nicht-zuerst-Liste",
    text: "Was du vorerst weglassen kannst. Damit du nicht an zehn Baustellen gleichzeitig arbeitest.",
  },
];
const FAQS = [
  [
    "Warum ist der Plan kostenlos?",
    "Wir möchten dir helfen, deinen nächsten sinnvollen Schritt zu erkennen. Wenn du danach Unterstützung möchtest und es passt, können wir über eine Zusammenarbeit sprechen. Der Plan verpflichtet dich zu nichts.",
  ],
  [
    "Muss ich einen Termin buchen?",
    "Nein. Der Plan ist ohne Terminbuchung zugänglich. Die kostenlose Praxisanalyse ist ein freiwilliger nächster Schritt.",
  ],
  [
    "Wie persönlich ist mein Plan?",
    "Deine Angaben zu Team, Zeit, Zielen, Angeboten und bisherigen Versuchen bestimmen die Engpasshypothese und die Reihenfolge der Aufgaben. Fehlende Informationen führen zu einer Klärungs- oder Messaufgabe statt zu erfundenen Potenzialen.",
  ],
  [
    "Wie lange dauert der Fragebogen?",
    "Plane ungefähr 6–9 Minuten ein. Das ist eine Schätzung, keine gemessene Zusage. Wenn du Zahlen nachschlagen möchtest, dauert es länger. Zahlen dürfen unbekannt bleiben.",
  ],
  [
    "Wird mein Plan mit KI erstellt?",
    "Die Erstellung erfolgt automatisiert; KI kann die Formulierung unterstützen. Rechnungen werden aus deinen Eingaben berechnet. Eine persönliche Prüfung durch Robin, Felix oder das Team ist nicht automatisch enthalten.",
  ],
  [
    "Wie bekomme ich meinen Plan?",
    "Nach bestätigter Abgabe wird der Plan erstellt und ist auf einer privaten Ergebnisseite lesbar. Du gibst am Ende eine gültige WhatsApp-Nummer für den angeforderten Planversand an. Die Seite zeigt transparent, ob automatischer Versand verfügbar, angenommen oder tatsächlich zugestellt ist. Ein Chatbutton ist eine manuelle Alternative, kein automatischer Versand.",
  ],
  [
    "Ich kenne meine Gewinnzahlen nicht genau. Ist das ein Problem?",
    "Nein. Lass unbekannte Zahlen leer. Wir behandeln sie nicht als null und erfinden kein Gewinnpotenzial. Der Plan nennt zuerst eine sinnvolle Messaufgabe. Schätzwerte werden von tatsächlichen Zahlen unterschieden.",
  ],
  [
    "Garantiert ihr Gewinne oder neue Mitarbeiter?",
    "Nein. Der Plan ist eine erste wirtschaftliche Orientierung, kein Ergebnisversprechen. Entwicklung und Resultate hängen von deiner Ausgangslage und Umsetzung ab.",
  ],
];
function StartCTA({ className = "" }: { className?: string }) {
  return (
    <a
      href="/praxis-wachstumsplan/start"
      className={`${growthPrimary} ${className}`}
    >
      Meinen kostenlosen Praxis-Wachstumsplan erstellen{" "}
      <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
    </a>
  );
}

export default function PraxisWachstumsplan() {
  usePageView("praxis-wachstumsplan");
  useEffect(() => {
    captureGrowthTracking();
  }, []);
  return (
    <>
      <SEO
        {...(SEO_CONFIG.praxisWachstumsplan || {
          title: "Dein kostenloser Praxis-Wachstumsplan | PhysioFreiheit",
          description:
            "Finde deinen ersten sinnvollen Engpass für mehr Gewinn bei weniger Behandlungsstunden. Mit drei Hebeln und einem persönlichen 30-Tage-Startplan.",
          canonical: "https://go.physiofreiheit.de/praxis-wachstumsplan",
        })}
      />
      <WachstumsplanLayout>
        <section className="relative isolate overflow-hidden border-b border-border">
          <div
            className="pointer-events-none absolute inset-0 -z-10"
            aria-hidden="true"
            style={{
              backgroundImage: `linear-gradient(100deg, rgba(6,15,28,.96), rgba(6,15,28,.87)), url(${ASSETS.heroBg})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <div className="container grid gap-10 pb-14 pt-8 lg:grid-cols-[1.45fr_1fr] lg:items-center lg:gap-12 lg:pb-20 lg:pt-12">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-sm border border-gold/40 bg-gold/5 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-gold sm:text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                Für Inhaber von Physiotherapiepraxen
              </p>
              <h1 className="font-display text-[1.9rem] font-extrabold leading-[1.16] tracking-tight sm:text-4xl lg:text-[2.7rem]">
                Dein Praxis-Wachstumsplan: Welchen Engpass solltest du zuerst
                lösen, um{" "}
                <span className="text-gradient-gold">
                  mehr Gewinn bei weniger Behandlungsstunden
                </span>{" "}
                zu erreichen?
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Finde deinen aktuell größten Engpass und erhalte deinen
                persönlichen Wachstumsplan mit drei spezifischen Hebeln für mehr
                Gewinn bei weniger Behandlungsstunden.
              </p>
              <ul className="my-6 space-y-3 text-sm sm:text-base">
                <GrowthCheck>
                  Eine klare Priorität statt zehn neuer Baustellen.
                </GrowthCheck>
                <GrowthCheck>
                  Aufgaben passend zu deinem Team und Zeitbudget.
                </GrowthCheck>
                <GrowthCheck>
                  Keine erfundenen Zahlen oder Ergebnisgarantien.
                </GrowthCheck>
              </ul>
              <StartCTA className="w-full sm:w-auto" />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Kostenlos · geschätzt 6–9 Minuten · keine Terminbuchung nötig
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Du entscheidest danach selbst, ob du deinen Plan mit uns
                besprechen möchtest.
              </p>
            </div>
            <aside
              className="relative rounded-2xl border border-gold/35 bg-gradient-to-br from-[#142b45] to-[#081424] p-6 shadow-2xl shadow-black/30 sm:p-8"
              aria-label="Aufbau deines Praxis-Wachstumsplans"
            >
              <div className="mb-5 flex items-center justify-between gap-4 border-b border-gold/20 pb-5">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] text-gold">
                  PhysioFreiheit
                </span>
                <Compass className="h-8 w-8 text-gold" aria-hidden="true" />
              </div>
              <p className="text-xs uppercase tracking-[.15em] text-muted-foreground">
                Deine nächsten Schritte. In der richtigen Reihenfolge.
              </p>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                Dein Praxis-
                <br />
                <span className="text-gold">Wachstumsplan</span>
              </h2>
              <ol className="my-7 space-y-4">
                {[
                  "Zielbild & erster Engpass",
                  "Drei priorisierte Hebel",
                  "Vier Wochen für den Start",
                ].map((text, index) => (
                  <li key={text} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-gold/10 text-xs font-bold text-gold">
                      0{index + 1}
                    </span>
                    <span className="text-sm font-medium">{text}</span>
                  </li>
                ))}
              </ol>
              <div className="rounded-lg border border-white/10 bg-navy-deep/70 p-4">
                <p className="text-sm font-semibold">
                  Nicht noch mehr arbeiten.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Zuerst verstehen, welcher Schritt für deine Praxis gerade
                  sinnvoll ist.
                </p>
              </div>
              <StartCTA className="mt-5 w-full" />
              <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">
                Darstellung der Planstruktur. Dein tatsächlicher Plan entsteht
                aus deinen Angaben.
              </p>
            </aside>
          </div>
        </section>
        <section
          className="container py-9 sm:py-11"
          aria-label="Qualifikationen und Veröffentlichungen"
        >
          <div className="mx-auto flex max-w-4xl flex-col items-center justify-center gap-8 md:flex-row md:gap-12">
            <div className="w-full max-w-2xl">
              <GrowthProof />
            </div>
            <a
              href="https://erfolg-magazin.de/100-berater-des-jahres-2027.html"
              target="_blank"
              rel="noopener noreferrer"
              className="flex shrink-0 items-center gap-4 rounded-xl border border-gold/25 bg-card/35 p-4 transition hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-gold"
              aria-label="Top 100 Berater des Jahres 2027 – Veröffentlichung im ERFOLG Magazin öffnen"
            >
              <img
                src="/images/top-berater-2027.webp"
                alt="Top 100 Berater des Jahres 2027 – ERFOLG Magazin"
                width={360}
                height={540}
                loading="lazy"
                className="h-36 w-24 rounded-sm object-contain"
              />
              <div className="max-w-40">
                <p className="text-xs font-bold uppercase tracking-[.12em] text-gold">
                  ERFOLG Magazin
                </p>
                <p className="mt-2 text-sm font-semibold leading-snug">
                  Top 100 Berater des Jahres 2027
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                  Anzeigensonderveröffentlichung
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold">
                  Veröffentlichung ansehen{" "}
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
            </a>
          </div>
        </section>
        <section className="container py-10 sm:py-14" id="dein-plan">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-gold">
              Klarheit vor Aktionismus
            </p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Sechs Bestandteile. Eine klare Richtung.
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Wachstum muss nicht mehr Patienten, Räume oder Mitarbeiter
              bedeuten. Entscheidend ist der Hebel, der dich deinem eigenen Ziel
              näherbringt.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {OUTPUTS.map(({ icon: Icon, title, text }, index) => (
              <article
                key={title}
                className="flex flex-col rounded-xl border border-border bg-card/45 p-6"
              >
                <div className="mb-5 flex items-center justify-between">
                  <Icon className="h-6 w-6 text-gold" aria-hidden="true" />
                  <span className="font-display text-xs font-bold text-gold/60">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {text}
                </p>
                <a
                  href="/praxis-wachstumsplan/start"
                  aria-label={`${title}: Meinen Praxis-Wachstumsplan erstellen`}
                  className="mt-auto inline-flex min-h-11 items-center gap-2 pt-5 text-sm font-semibold text-gold hover:underline focus-visible:outline-2 focus-visible:outline-gold"
                >
                  Meinen Plan erstellen{" "}
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </section>
        <section className="border-y border-border bg-card/25">
          <div className="container py-12 sm:py-16">
            <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-gold">
                  So funktioniert es
                </p>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                  Deine Praxis.
                  <br />
                  Deine Ausgangslage.
                  <br />
                  <span className="text-gold">Dein nächster Schritt.</span>
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                  Unbekannte Zahlen dürfen leer bleiben. Je konkreter deine
                  Angaben sind, desto nachvollziehbarer wird die Orientierung.
                </p>
              </div>
              <ol className="space-y-6">
                {[
                  [
                    "Beschreibe deine Ausgangslage",
                    "Team, Website, Nachfrage, Arbeitszeit, Angebote und Ziele. Kontaktdaten kommen erst ganz am Ende.",
                  ],
                  [
                    "Lies deinen persönlichen Startplan",
                    "Deine Antworten bestimmen die Priorität. Die öffentliche Website ergänzt belegbare Hinweise; fehlende Messdaten bleiben als unbekannt gekennzeichnet.",
                  ],
                  [
                    "Entscheide selbst, wie du weitergehst",
                    "Setze die erste Aufgabe selbst um oder besprich deinen Plan freiwillig in einer kostenlosen Praxisanalyse.",
                  ],
                ].map(([title, text], index) => (
                  <li key={title} className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/10 text-sm font-bold text-gold">
                      {index + 1}
                    </span>
                    <div>
                      <h3 className="text-base font-bold">{title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="mt-8 text-center">
              <StartCTA />
              <p className="mt-3 text-xs text-muted-foreground">
                Kein Termin. Keine verpflichtende Zusammenarbeit.
              </p>
            </div>
          </div>
        </section>
        <section className="container py-12 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <Users className="mb-4 h-7 w-7 text-gold" aria-hidden="true" />
              <h2 className="text-2xl font-bold sm:text-3xl">
                Nicht jede Praxis braucht zuerst mehr Reichweite.
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                Bei offenen Stellen prüfen wir zuerst die Voraussetzungen: ein
                tragfähiger Arbeitsplatz, Räume und Einarbeitungsverantwortung.
                Danach können No-Competition-Highlight, Bewerbersichtbarkeit,
                Gehaltsoptimierung und psychologisch verkaufsoptimierte
                Stellenanzeigen relevant werden. Eine Agentur ersetzt kein
                eigenes Therapeuten-System.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Bei bestehenden Angeboten kann der Engpass im Empfehlungsablauf
                liegen. Fehlt ein passendes Transformationsangebot, beginnt die
                Arbeit bei Angebotsklarheit und Expertenpositionierung.
                Kostenoptimierte Online-Umsätze sind eine mögliche Richtung,
                keine automatische Empfehlung für jede Praxis.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/45 p-6 sm:p-8">
              <h3 className="text-xl font-bold">
                Was dir das im Alltag bringt
              </h3>
              <ul className="mt-5 space-y-4 text-sm leading-relaxed">
                <GrowthCheck>
                  Du triffst eine Entscheidung, statt Recruiting, Kurse und
                  Website gleichzeitig anzufangen.
                </GrowthCheck>
                <GrowthCheck>
                  Du erkennst, ob Angebote, Team, Empfehlung oder Verantwortung
                  zuerst Aufmerksamkeit brauchen.
                </GrowthCheck>
                <GrowthCheck>
                  Du bekommst eine Aufgabe, die zwischen Behandlung, Teamfragen
                  und Abrechnung Platz finden kann.
                </GrowthCheck>
                <GrowthCheck>
                  Ein patientenfreier Freitag wird als dein mögliches Ziel
                  betrachtet, nicht als versprochenes Ergebnis.
                </GrowthCheck>
              </ul>
              <StartCTA className="mt-6 w-full" />
            </div>
          </div>
        </section>
        <section className="container pb-12 sm:pb-16">
          <div className="rounded-2xl border border-gold/25 bg-gradient-to-br from-card to-navy p-6 sm:p-9">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.13em] text-gold">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Hinter dem Plan steht PhysioFreiheit
                </p>
                <h2 className="mt-4 text-2xl font-bold">
                  Robin Nürnberg & Felix Brandt
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  Gemeinsam mit ihrem Team haben sie über 200 Physiopraxen bei
                  der Digitalisierung begleitet. Im Fokus stehen passende
                  Angebote, klare Abläufe und Systeme für den Praxisalltag. Die
                  Original-Zertifikate oben belegen persönliche Qualifikationen,
                  keine garantierten Kundenergebnisse.
                </p>
                <a
                  href="https://physiofreiheit.de"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold hover:underline"
                >
                  Öffentliche Erfahrungsberichte & mehr über uns{" "}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
              <div className="rounded-xl border border-white/10 bg-navy-deep/40 p-5">
                <h3 className="text-base font-bold">
                  Wenn du später Unterstützung möchtest
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Je nach Bedarf können das Online-Praxis-Übertragssystem, das
                  Team-Praxis-System oder der unternehmerische Austausch in der
                  PhysioFreiheit Mastermind Gesprächsoptionen sein.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Die lokale Patientengewinnungsmaschine ist in Vorbereitung.
                  Der Plan nimmt weder eine Zusammenarbeit noch einen Preis
                  vorweg.
                </p>
              </div>
            </div>
            <p className="mt-6 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
              Automatisierte Orientierung, gegebenenfalls mit KI-Unterstützung.
              Eine persönliche Prüfung ist nicht automatisch enthalten. Digitale
              Informations- und Betreuungsleistungen können unterstützt werden;
              autonome medizinische Entscheidungen sind nicht Bestandteil des
              Plans.
            </p>
          </div>
        </section>
        <section className="container max-w-4xl pb-14">
          <div className="mb-7 flex items-center gap-3">
            <CircleHelp className="h-6 w-6 text-gold" aria-hidden="true" />
            <h2 className="text-2xl font-bold sm:text-3xl">Noch Fragen?</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map(([question, answer]) => (
              <details
                key={question}
                className="group rounded-xl border border-border bg-card/30"
              >
                <summary className="cursor-pointer px-5 py-5 text-sm font-semibold marker:text-gold focus-visible:outline-2 focus-visible:outline-gold sm:text-base">
                  {question}
                </summary>
                <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
        <section
          className="relative isolate overflow-hidden border-t border-gold/20 bg-gradient-to-br from-[#142b45] via-navy to-navy-deep"
          aria-label="Dein nächster Schritt mit Robin und Felix"
        >
          <div className="container grid items-center gap-8 pt-12 sm:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:pt-12">
            <div className="pb-0 text-center lg:pb-12 lg:text-left">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-gold">
                Robin & Felix · PhysioFreiheit
              </p>
              <h2 className="mx-auto mt-4 max-w-3xl text-2xl font-bold sm:text-3xl lg:mx-0">
                Welcher Schritt macht für deine Praxis{" "}
                <span className="text-gold">jetzt</span> am meisten Sinn?
              </h2>
              <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-muted-foreground lg:mx-0">
                Kläre zuerst die Reihenfolge. Hol dir deinen
                Praxis-Wachstumsplan und entscheide danach, wie du weitergehen
                möchtest.
              </p>
              <StartCTA className="mt-6 w-full sm:w-auto" />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Kostenlos · ohne Terminbuchung · deine nächsten drei Hebel
              </p>
            </div>
            <figure className="mx-auto w-full max-w-sm self-end lg:max-w-md">
              <img
                src="/images/robin-felix-wachstumsplan.webp"
                alt="Robin Nürnberg und Felix Brandt, die Gründer von PhysioFreiheit"
                width={900}
                height={1021}
                loading="lazy"
                className="mx-auto block h-auto max-h-[430px] w-full object-contain object-bottom drop-shadow-2xl"
              />
              <figcaption className="py-3 text-center text-xs text-muted-foreground">
                Robin Nürnberg & Felix Brandt
              </figcaption>
            </figure>
          </div>
        </section>
      </WachstumsplanLayout>
    </>
  );
}
