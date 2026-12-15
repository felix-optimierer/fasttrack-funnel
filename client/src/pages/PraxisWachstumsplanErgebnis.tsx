import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  Compass,
  ExternalLink,
  ListChecks,
  Printer,
  RefreshCw,
  Target,
  Waypoints,
} from "lucide-react";
import { SEO } from "@/components/SEO";
import { SEO_CONFIG } from "@/lib/seo-config";
import {
  consumePrivateGrowthLink,
  friendlyGrowthError,
  growthRequest,
  safeExternalUrl,
  useGrowthStatus,
  usePrivateGrowthMeta,
} from "@/lib/wachstumsplan";
import {
  GROWTH_NOTE,
  GrowthBooking,
  GrowthDelivery,
  GrowthEmptyAccess,
  GrowthError,
  GrowthProof,
  GrowthWorking,
  WachstumsplanLayout,
  growthSecondary,
} from "@/components/WachstumsplanLayout";
import type { WebsiteAnalysis } from "@shared/wachstumsplan";

function Source({
  url,
  label = "Quelle öffnen",
}: {
  url: string;
  label?: string;
}) {
  const href = safeExternalUrl(url);
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      className="mt-2 inline-flex items-center gap-1 break-all text-xs font-medium text-gold underline underline-offset-2 print:text-black"
    >
      {label}
      <ExternalLink
        className="h-3 w-3 shrink-0 print:hidden"
        aria-hidden="true"
      />
    </a>
  ) : (
    <p className="mt-2 text-xs text-muted-foreground">
      Kein öffentlicher Quellenlink verfügbar.
    </p>
  );
}
function PlanSection({
  number,
  title,
  icon,
  children,
}: {
  number: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card/35 p-5 sm:p-7 print:break-inside-avoid print:rounded-none print:border-gray-300 print:bg-white print:p-4">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold/25 bg-gold/10 text-sm font-bold text-gold print:text-black">
          {number}
        </span>
        <h2 className="flex-1 text-xl font-bold sm:text-2xl">{title}</h2>
        <span className="text-gold print:hidden">{icon}</span>
      </div>
      {children}
    </section>
  );
}
function WebsiteFindings({ analysis }: { analysis: WebsiteAnalysis }) {
  return (
    <section className="rounded-2xl border border-border bg-card/20 p-5 sm:p-7 print:break-inside-avoid print:border-gray-300 print:bg-white">
      <p className="text-xs font-bold uppercase tracking-[.15em] text-gold print:text-black">
        Ergänzende Hinweise aus der öffentlichen Website
      </p>
      <h2 className="mt-3 text-xl font-bold">
        Was belegt ist – und was offen bleibt.
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground print:text-gray-700">
        Website-Angaben können veraltet sein. Eine beobachtete Team-Kopfzahl ist
        keine verifizierte aktuelle Mitarbeiterzahl und kein Vollzeitäquivalent.
      </p>
      <Source url={analysis.website} label="Analysierte Praxis-Website" />
      {analysis.facts?.length > 0 && (
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {analysis.facts.map((fact, index) => (
            <div
              key={`${fact.label}-${index}`}
              className="rounded-lg border border-white/10 bg-navy-deep/40 p-4 print:border-gray-300 print:bg-white"
            >
              <dt className="text-xs font-semibold text-muted-foreground print:text-gray-600">
                {fact.label}{" "}
                <span className="ml-1 text-[10px] uppercase text-gold print:text-black">
                  {fact.confidence === "belegt" ? "Belegt" : "Hinweis"}
                </span>
              </dt>
              <dd className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed">
                {fact.value}
              </dd>
              <Source url={fact.source} />
            </div>
          ))}
        </dl>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 p-4 print:border-gray-300">
          <h3 className="text-sm font-bold">Öffentlich genannte Entscheider</h3>
          <p className="mt-2 text-sm text-muted-foreground print:text-gray-700">
            {analysis.decisionMakers?.length
              ? analysis.decisionMakers.join(", ")
              : "Nicht belegt / keine Angaben gefunden."}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 p-4 print:border-gray-300">
          <h3 className="text-sm font-bold">Sichtbare Team-Kopfzahl</h3>
          <p className="mt-2 text-sm text-muted-foreground print:text-gray-700">
            {analysis.teamObserved === null ||
            analysis.teamObserved === undefined
              ? "Nicht belegt / unbekannt."
              : `${analysis.teamObserved} auf der Website beobachtet. Keine verifizierten aktuellen FTE.`}
          </p>
        </div>
      </div>
      {analysis.services?.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-bold">
            Öffentlich beschriebene Leistungen
          </h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {analysis.services.map((service, index) => (
              <li
                key={`${service}-${index}`}
                className="rounded-md border border-white/10 bg-navy/70 px-3 py-2 text-xs print:border-gray-300 print:bg-white"
              >
                {service}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 rounded-lg border border-gold/20 bg-gold/5 p-4 print:border-gray-300 print:bg-white">
        <h3 className="text-sm font-bold">Bewertungen</h3>
        {analysis.reviews && safeExternalUrl(analysis.reviews.source) ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground print:text-gray-700">
              {analysis.reviews.average === null
                ? "Durchschnitt unbekannt"
                : `Durchschnitt: ${analysis.reviews.average.toLocaleString("de-DE")}`}
              {" · "}
              {analysis.reviews.count === null
                ? "Anzahl unbekannt"
                : `${analysis.reviews.count.toLocaleString("de-DE")} Bewertungen`}
              {" · "}
              {analysis.reviews.origin === "Google"
                ? "Quelle: Google"
                : "Angabe auf der Website, nicht unabhängig bei Google geprüft"}
            </p>
            <Source
              url={analysis.reviews.source}
              label="Bewertungsquelle ansehen"
            />
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground print:text-gray-700">
            Keine belastbar belegte Bewertungszahl oder Durchschnittsbewertung
            verfügbar.
          </p>
        )}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 p-4 print:border-gray-300">
          <h3 className="text-sm font-bold">Google-Rankings</h3>
          <p className="mt-2 text-sm text-muted-foreground print:text-gray-700">
            {analysis.visibility.google}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 p-4 print:border-gray-300">
          <h3 className="text-sm font-bold">KI-Sichtbarkeit</h3>
          <p className="mt-2 text-sm text-muted-foreground print:text-gray-700">
            {analysis.visibility.ai}
          </p>
        </div>
      </div>
      {analysis.notes?.length > 0 && (
        <ul className="mt-5 space-y-2 text-xs leading-relaxed text-muted-foreground print:text-gray-700">
          {analysis.notes.map((note, index) => (
            <li key={index}>• {note}</li>
          ))}
        </ul>
      )}
      {analysis.pages?.length > 0 && (
        <details className="mt-5 rounded-lg border border-white/10 p-4 print:border-gray-300">
          <summary className="cursor-pointer text-sm font-semibold marker:text-gold">
            Öffentliche Quellen ({analysis.pages.length})
          </summary>
          <ul className="mt-3 space-y-3">
            {analysis.pages.map((page, index) => (
              <li key={`${page.url}-${index}`}>
                <Source
                  url={page.url}
                  label={page.title || "Analysierte Seite"}
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
export default function PraxisWachstumsplanErgebnis() {
  const [session] = useState(consumePrivateGrowthLink);
  const { status, error, refreshing, refresh } = useGrowthStatus(session);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  usePrivateGrowthMeta();
  const plan = status?.planStatus === "ready" ? status.plan : null;
  const canRetry = Boolean(
    status &&
      status.deliveryStatus !== "uncertain" &&
      (status.planStatus === "failed" || status.deliveryStatus === "failed")
  );
  async function retry() {
    if (!session || !canRetry || retrying) return;
    setRetrying(true);
    setRetryError("");
    try {
      await growthRequest(
        `/${encodeURIComponent(session.id)}/retry`,
        session,
        {}
      );
      await refresh();
    } catch (failure) {
      setRetryError(friendlyGrowthError(failure));
    } finally {
      setRetrying(false);
    }
  }
  const money = (value: number) =>
    new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 2,
    }).format(value);
  return (
    <>
      <SEO
        {...(SEO_CONFIG.praxisWachstumsplanErgebnis || {
          title: "Dein privater Praxis-Wachstumsplan | PhysioFreiheit",
          description:
            "Deine persönliche wirtschaftliche Orientierung mit priorisierten Hebeln und vierwöchigem Startplan.",
        })}
      />
      <style>{`@media print { @page { margin: 16mm; } html, body { background: white !important; color: #111827 !important; } #growth-print-plan { color: #111827; max-width: none; padding: 0; } #growth-print-plan h1, #growth-print-plan h2, #growth-print-plan h3 { color: #111827; } #growth-print-plan p, #growth-print-plan li { color: #374151; } #growth-print-plan a { color: #111827; } #growth-print-plan details { display: block; } #growth-print-plan details > * { display: block; } .seo-legal-nav { display: none !important; } }`}</style>
      <WachstumsplanLayout privatePage>
        {!session ? (
          <GrowthEmptyAccess />
        ) : (
          <div
            id="growth-print-plan"
            className="container mx-auto max-w-4xl pb-14 pt-7 sm:pt-10"
          >
            <div className="mb-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs font-bold uppercase tracking-[.16em] text-gold print:text-black">
                  PhysioFreiheit · Dein privater Plan
                </p>
                {plan && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className={`${growthSecondary} print:hidden`}
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    Plan drucken
                  </button>
                )}
              </div>
              <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">
                Dein Praxis-Wachstumsplan
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                Eine erste Orientierung aus deinen Angaben. Die Reihenfolge ist
                wichtiger als möglichst viele Maßnahmen. Prüfe Annahmen und
                Zahlen, bevor du etwas umsetzt.
              </p>
            </div>
            {error && (
              <div className="mb-5 print:hidden">
                <GrowthError retry={() => void refresh()} retrying={refreshing}>
                  {error}
                </GrowthError>
              </div>
            )}
            {plan ? (
              <div className="space-y-5">
                <PlanSection
                  number="01"
                  title="Dein Zielbild"
                  icon={<Target className="h-5 w-5" aria-hidden="true" />}
                >
                  <p className="whitespace-pre-line text-base leading-relaxed">
                    {plan.goal}
                  </p>
                </PlanSection>
                <PlanSection
                  number="02"
                  title="Dein erster Engpass"
                  icon={<Compass className="h-5 w-5" aria-hidden="true" />}
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[.1em] text-gold print:text-gray-600">
                    Begründete Arbeitshypothese, keine gesicherte Diagnose
                  </p>
                  <h3 className="text-lg font-bold">{plan.bottleneck.title}</h3>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                    {plan.bottleneck.reason}
                  </p>
                </PlanSection>
                <PlanSection
                  number="03"
                  title="Deine wirtschaftliche Orientierung"
                  icon={
                    <ChartNoAxesCombined
                      className="h-5 w-5"
                      aria-hidden="true"
                    />
                  }
                >
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                    {plan.economics.text}
                  </p>
                  <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-gold/20 bg-gold/5 p-4 print:border-gray-300 print:bg-white">
                      <dt className="text-xs text-muted-foreground print:text-gray-600">
                        Deckungsbeitrag je Verkauf
                      </dt>
                      <dd className="mt-2 text-xl font-bold text-gold print:text-black">
                        {plan.economics.contributionPerSale === null
                          ? "Nicht berechenbar"
                          : money(plan.economics.contributionPerSale)}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-gold/20 bg-gold/5 p-4 print:border-gray-300 print:bg-white">
                      <dt className="text-xs text-muted-foreground print:text-gray-600">
                        Rechnerisch erforderliche Verkäufe
                      </dt>
                      <dd className="mt-2 text-xl font-bold text-gold print:text-black">
                        {plan.economics.requiredSales === null
                          ? "Nicht berechenbar"
                          : plan.economics.requiredSales.toLocaleString(
                              "de-DE"
                            )}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground print:text-gray-700">
                    Szenario, keine Prognose: Umsatz ist nicht Deckungsbeitrag
                    und Deckungsbeitrag ist nicht Gewinn. Weitere Kosten,
                    tatsächliche Nachfrage und Kapazität müssen geprüft werden.
                    Unbekannte Angaben werden nicht als 0 behandelt.
                  </p>
                </PlanSection>
                <PlanSection
                  number="04"
                  title="Deine drei priorisierten Hebel"
                  icon={<ListChecks className="h-5 w-5" aria-hidden="true" />}
                >
                  <ol className="space-y-4">
                    {plan.levers.map((lever, index) => (
                      <li
                        key={`${lever.title}-${index}`}
                        className="rounded-xl border border-white/10 bg-navy-deep/30 p-4 print:break-inside-avoid print:border-gray-300 print:bg-white"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-[.12em] text-gold print:text-gray-600">
                          {index === 0
                            ? "Zuerst"
                            : `Danach · Priorität ${index + 1}`}
                        </p>
                        <h3 className="mt-2 text-base font-bold">
                          {lever.title}
                        </h3>
                        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                          {lever.action}
                        </p>
                        <dl className="mt-4 grid gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2">
                          <div>
                            <dt className="font-semibold">
                              Vorgeschlagene Zuständigkeit
                            </dt>
                            <dd className="mt-1 leading-relaxed text-muted-foreground print:text-gray-700">
                              {lever.owner}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Messgröße</dt>
                            <dd className="mt-1 leading-relaxed text-muted-foreground print:text-gray-700">
                              {lever.metric}
                            </dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ol>
                </PlanSection>
                <PlanSection
                  number="05"
                  title="Dein 30-Tage-Startplan"
                  icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
                >
                  <p className="mb-5 text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                    Vier Wochen als Planungszeitraum, angepasst an deine
                    Entwicklungszeit. Keine Frist für garantierte Gewinne oder
                    Einstellungen.
                  </p>
                  <ol className="space-y-4">
                    {plan.weeks.map((week, index) => (
                      <li
                        key={`${week.week}-${index}`}
                        className="flex items-start gap-4 rounded-xl border border-white/10 p-4 print:break-inside-avoid print:border-gray-300"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-gold/5 text-sm font-bold text-gold print:text-black">
                          {week.week}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold">
                            Woche {week.week}
                          </h3>
                          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                            {week.action}
                          </p>
                          <p className="mt-3 text-xs leading-relaxed">
                            <span className="font-semibold">
                              Zwischenstand:{" "}
                            </span>
                            {week.metric}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </PlanSection>
                <PlanSection
                  number="06"
                  title="Was du vorerst weglassen kannst"
                  icon={<Waypoints className="h-5 w-5" aria-hidden="true" />}
                >
                  <ul className="space-y-3">
                    {plan.defer.map((item, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-3 text-sm leading-relaxed"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-gold print:text-black"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 rounded-lg border border-gold/20 bg-gold/5 p-4 print:border-gray-300 print:bg-white">
                    <h3 className="text-sm font-bold">
                      Wenn der erste Schritt greift
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                      {plan.nextStep}
                    </p>
                    {plan.offer && (
                      <p className="mt-3 text-xs leading-relaxed text-muted-foreground print:text-gray-700">
                        Mögliche Unterstützung im freiwilligen Gespräch:{" "}
                        {plan.offer}. Keine Zusage einer Zusammenarbeit,
                        Leistung oder eines Preises.
                      </p>
                    )}
                  </div>
                </PlanSection>
                {plan.aiSummary && (
                  <section className="rounded-xl border border-border bg-card/20 p-5 print:border-gray-300 print:bg-white">
                    <h2 className="text-base font-bold">
                      Ergänzende Erklärung
                    </h2>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                      {plan.aiSummary}
                    </p>
                    <p className="mt-3 text-xs text-muted-foreground print:text-gray-700">
                      Mit KI formulierte Ergänzung. Keine persönliche Prüfung
                      und keine eigenständige medizinische Empfehlung.
                    </p>
                  </section>
                )}
                {status?.analysis ? (
                  <WebsiteFindings analysis={status.analysis} />
                ) : (
                  <section className="rounded-xl border border-border bg-card/20 p-5 print:border-gray-300 print:bg-white">
                    <h2 className="text-base font-bold">
                      Öffentliche Website-Hinweise
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground print:text-gray-700">
                      Es liegen keine bestätigten Website-Hinweise vor. Team,
                      Entscheider und Bewertungen werden nicht ergänzt oder
                      erfunden. Google-Rankings und KI-Sichtbarkeit: nicht
                      gemessen.
                    </p>
                  </section>
                )}
                {plan.decisionInvite && (
                  <section className="hidden rounded-lg border border-gray-300 p-4 text-sm leading-relaxed print:block">
                    <h2 className="mb-2 text-base font-bold">
                      Entscheidungen gemeinsam tragen
                    </h2>
                    {plan.decisionInvite}
                  </section>
                )}
                <div className="print:hidden">
                  <GrowthBooking decisionInvite={plan.decisionInvite} />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground print:text-gray-700">
                  {GROWTH_NOTE}
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {status?.planStatus === "failed" ? (
                  <GrowthError>
                    Dein Plan konnte noch nicht fertiggestellt werden. Die
                    bestehende Abgabe bleibt erhalten. Bitte starte nicht
                    vorsorglich einen neuen Fragebogen.
                  </GrowthError>
                ) : status?.planStatus === "draft" ? (
                  <section className="rounded-xl border border-border bg-card/30 p-6">
                    <h2 className="text-xl font-bold">
                      Deine Angaben sind noch nicht vollständig abgegeben.
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      Kehre zum erhaltenen Fragebogen zurück und bestätige die
                      letzte Seite.
                    </p>
                    <a
                      href="/praxis-wachstumsplan/start"
                      className={`${growthSecondary} mt-5`}
                    >
                      Fragebogen fortsetzen{" "}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </section>
                ) : (
                  <GrowthWorking />
                )}
              </div>
            )}
            {status && (
              <div className="mt-5 print:hidden">
                <GrowthDelivery status={status} />
              </div>
            )}
            {canRetry && (
              <div className="mt-5 print:hidden">
                <button
                  type="button"
                  disabled={retrying}
                  onClick={() => void retry()}
                  className={growthSecondary}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {retrying
                    ? "Wiederholung wird angefragt …"
                    : "Fehlgeschlagenen Schritt erneut anfragen"}
                </button>
                {retryError && (
                  <div className="mt-3">
                    <GrowthError
                      retry={() => void refresh()}
                      retrying={refreshing}
                    >
                      {retryError}
                    </GrowthError>
                  </div>
                )}
              </div>
            )}
            <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground print:hidden">
              Dein Zugang ist privat. Gib deinen ursprünglichen Planlink nur an
              Personen weiter, die deinen Plan lesen dürfen. Die Adresse nach
              dem Öffnen enthält keinen Zugriffsschlüssel.
            </p>
            <div className="mt-10 print:hidden">
              <GrowthProof compact />
            </div>
          </div>
        )}
      </WachstumsplanLayout>
    </>
  );
}
