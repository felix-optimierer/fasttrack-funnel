import { useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  Compass,
  ListChecks,
  ShieldCheck,
  Target,
  Users,
  Waypoints,
} from "lucide-react";
import { SEO } from "@/components/SEO";
import { TripleSeals } from "@/components/funnel";
import { SEO_CONFIG } from "@/lib/seo-config";
import { usePageView } from "@/hooks/usePageView";
import { captureGrowthTracking } from "@/lib/wachstumsplan";
import {
  GrowthCustomerProof,
  GrowthExpertWidget,
} from "@/components/GrowthLandingProof";
import {
  GrowthCheck,
  GrowthProof,
  WachstumsplanLayout,
  growthPrimary,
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
    "Du sollst erkennen, wo du in deiner Praxis zuerst ansetzen kannst. Wenn du dabei Unterstützung möchtest, kannst du anschließend mit uns über eine Zusammenarbeit sprechen.",
  ],
  [
    "Wie persönlich ist mein Plan?",
    "Der Plan berücksichtigt dein Team, deine verfügbare Zeit und das, was du erreichen möchtest. Deine Angebote und bisherigen Versuche fließen ebenfalls ein. Daraus ergibt sich, welchen Engpass du zuerst angehen solltest.",
  ],
  [
    "Welche Angaben brauche ich?",
    "Du beantwortest Fragen zu deiner Praxis und deinen Zielen. Halte deine Website bereit. Wirtschaftliche Zahlen kannst du schätzen oder leer lassen, wenn du sie gerade nicht kennst. Deinen Namen, deine E-Mail und WhatsApp-Nummer gibst du erst am Ende an.",
  ],
  [
    "Wird mein Plan mit KI erstellt?",
    "Der Plan wird automatisch aus deinen Angaben erstellt. KI kann dabei helfen, die Empfehlungen zu erklären; berechnet wird mit deinen eingegebenen Zahlen. Robin, Felix und das Team prüfen den Plan nicht persönlich vor der Auslieferung.",
  ],
  [
    "Wie bekomme ich meinen Plan?",
    "Nach dem Absenden kannst du deinen Plan auf einer privaten Ergebnisseite lesen. Deine WhatsApp-Nummer gibst du für die Zusendung an. Auf der Ergebnisseite siehst du den Versandstatus. Ist der automatische Versand nicht verfügbar, kannst du dort selbst unseren WhatsApp-Chat öffnen.",
  ],
  [
    "Ich kenne meine Gewinnzahlen nicht genau. Ist das ein Problem?",
    "Du kannst unbekannte Zahlen leer lassen. Dein Plan zeigt dann, welche Zahl du als Nächstes ermitteln solltest. Schätzwerte bleiben als solche erkennbar.",
  ],
  [
    "Garantiert ihr Gewinne oder neue Mitarbeiter?",
    "Nein. Der Plan ist eine erste wirtschaftliche Orientierung, kein Ergebnisversprechen. Entwicklung und Resultate hängen von deiner Ausgangslage und Umsetzung ab.",
  ],
];
function StartCTA({
  className = "",
  label = "Jetzt deinen kostenlosen Wachstumsplan erstellen",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <a
      href="/praxis-wachstumsplan/start"
      className={`${growthPrimary} ${className}`}
    >
      {label} <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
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
        <section
          className="relative isolate overflow-hidden border-b border-gold/20"
          aria-label="Dein persönlicher Praxis-Wachstumsplan"
          data-growth-hero
        >
          <div
            className="pointer-events-none absolute inset-0 -z-10"
            aria-hidden="true"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(6,15,28,.92) 0%, rgba(6,15,28,.64) 45%, rgba(6,15,28,.24) 100%), linear-gradient(90deg, rgba(6,15,28,.88), transparent 78%), url(/images/praxis-wachstumsplan-hero.webp)",
              backgroundSize: "cover",
              backgroundPosition: "center bottom",
            }}
          />
          <div className="container max-w-[1240px] pb-6 pt-2 sm:pt-5 lg:pt-5">
            <p className="mb-2 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-gold sm:text-xs lg:mb-3">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Dein kostenloser Praxis-Wachstumsplan
            </p>
            <h1 className="max-w-none font-display text-2xl font-extrabold leading-[1.12] tracking-tight min-[375px]:text-[1.65rem] sm:text-[2rem] lg:text-[2.25rem] xl:text-[2.625rem]">
              Finde in 90 Sekunden deine 3 individuellen Hebel{" "}
              <span className="text-gradient-gold lg:block">
                für mehr Gewinn bei weniger Behandlungsstunden.
              </span>
            </h1>
            <div className="mt-3" data-growth-subheadline>
              <p className="max-w-none text-sm leading-[1.4] text-slate-200 min-[375px]:text-[15px] sm:text-lg lg:leading-[1.5]">
                Nach über{" "}
                <strong className="font-bold text-white">
                  270 betreuten Praxen
                </strong>{" "}
                wissen wir genau was wann zu tun ist.{" "}
                <br />
                Beantworte ein paar Fragen und erhalte Klarheit mit einem{" "}
                <strong className="font-bold text-white">
                  persönlichen Wachstumsplan
                </strong>{" "}
                für deinen{" "}
                <strong className="font-bold text-white">
                  aktuellen Engpass
                </strong>{" "}
                durch unser{" "}
                <strong className="font-bold text-white">
                  PhysioFreiheit-System
                </strong>
              </p>
            </div>
            <div className="mt-4 grid gap-5 lg:mt-5 lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-10">
              <div className="flex flex-col">
                <ul
                  className="order-3 mt-5 space-y-2 text-sm text-slate-200 lg:order-1 lg:mt-0"
                  data-growth-hero-bullets
                >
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
                <div className="order-1 lg:order-2">
                  <StartCTA className="w-full px-4 sm:w-auto lg:mt-4 lg:px-6" />
                  <div className="mt-2.5">
                    <GrowthCustomerProof />
                  </div>
                </div>
                <div
                  className="order-4 mt-5 flex flex-col gap-3 min-[480px]:flex-row min-[480px]:items-center lg:order-3 lg:mt-5"
                  data-growth-hero-credentials
                >
                  <div className="min-w-0 flex-1">
                    <TripleSeals />
                    <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-[.08em] text-slate-300">
                      Dreifach TÜV-zertifiziert
                    </p>
                  </div>
                  <GrowthExpertWidget />
                </div>
              </div>
              <figure
                className="mx-auto w-full max-w-[260px] self-start sm:max-w-[300px] lg:max-w-[340px]"
                data-growth-hero-founders
              >
                <img
                  src="/images/robin-felix-wachstumsplan.webp"
                  alt="Robin Nürnberg und Felix Brandt, Gründer von PhysioFreiheit"
                  width={900}
                  height={1021}
                  fetchPriority="high"
                  className="mx-auto block h-auto max-h-[340px] w-auto max-w-full object-contain drop-shadow-2xl lg:max-h-[350px]"
                />
                <figcaption className="pt-2 text-center text-xs font-medium text-white">
                  Robin Nürnberg & Felix Brandt
                </figcaption>
              </figure>
            </div>
          </div>
          <p className="absolute bottom-2 left-3 text-[9px] text-slate-300/75 sm:left-6">
            Mockup-Vorschau · KI-generiert
          </p>
        </section>
        <section
          className="container py-9 sm:py-11"
          aria-label="Qualifikationen und Veröffentlichungen"
        >
          <div className="mx-auto flex max-w-4xl flex-col items-center justify-center gap-8 md:flex-row md:gap-12">
            <div className="w-full max-w-2xl">
              <GrowthProof practiceCount={270} />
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
              Das bekommst du
            </p>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Ein Wachstumsplan, mit dem du konkret anfangen kannst
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Was du als Nächstes tun solltest, hängt von deiner Praxis ab. Dein
              Plan hilft dir, die passende Aufgabe zu finden und sie im Alltag
              umzusetzen.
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
                  Finde heraus, wo du in deiner Praxis zuerst ansetzen solltest
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                  Beschreibe, was dich im Praxisalltag beschäftigt und was sich
                  ändern soll. Falls du eine Zahl gerade nicht kennst, lässt du
                  sie einfach leer.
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
                    "Aus deinen Antworten entsteht ein Plan für deinen wichtigsten Engpass. Informationen von deiner Website ergänzen deine Angaben.",
                  ],
                  [
                    "Beginne mit der ersten Aufgabe",
                    "Dein Plan schlägt vor, wer die Aufgabe übernimmt und woran du den Fortschritt erkennst. Wenn du Unterstützung möchtest, kannst du den Plan mit uns besprechen.",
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
                  Mit unserem Team haben wir über 270 Physiopraxen begleitet.
                  Diese Erfahrung steckt im PhysioFreiheit-System und hilft uns,
                  passende Angebote und Abläufe für den Praxisalltag zu
                  entwickeln.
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
                  PhysioFreiheit Mastermind zu deiner Praxis passen.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Die lokale Patientengewinnungsmaschine ist in Vorbereitung.
                </p>
              </div>
            </div>
            <p className="mt-6 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
              Der Plan wird automatisch aus deinen Angaben erstellt und dient
              deiner unternehmerischen Orientierung. Mehr zur Erstellung findest
              du in den Fragen unten.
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
                Hol dir deinen persönlichen Wachstumsplan und finde heraus,
                welcher Hebel dich deinem Ziel näherbringen kann.
              </p>
              <StartCTA className="mt-6 w-full sm:w-auto" />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Dein persönlicher Plan ist kostenlos.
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
