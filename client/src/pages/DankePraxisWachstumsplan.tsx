import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, Play, RefreshCw } from "lucide-react";
import { SEO } from "@/components/SEO";
import { SEO_CONFIG } from "@/lib/seo-config";
import {
  GROWTH_BOOKING_URL,
  GROWTH_RESULT_URL,
  growthNavigationUrl,
  consumePrivateGrowthLink,
  friendlyGrowthError,
  growthRequest,
  useGrowthStatus,
  usePrivateGrowthMeta,
} from "@/lib/wachstumsplan";
import {
  GrowthDelivery,
  GrowthEmptyAccess,
  GrowthError,
  GrowthProgress,
  GrowthProof,
  GrowthWorking,
  WachstumsplanLayout,
  growthPrimary,
  growthSecondary,
} from "@/components/WachstumsplanLayout";

/** Only the dedicated, configured original video; never another funnel's clip. */
export function GrowthThankyouVideo() {
  const [playing, setPlaying] = useState(false);
  const mediaId = import.meta.env.VITE_GROWTH_THANKYOU_WISTIA_ID;
  if (typeof mediaId !== "string" || !/^[a-z0-9]{10}$/.test(mediaId))
    return null;

  return (
    <section
      aria-labelledby="growth-thankyou-video-title"
      className="mx-auto w-full max-w-lg rounded-2xl border border-border bg-card/40 p-4 sm:p-5"
    >
      <h2 id="growth-thankyou-video-title" className="text-base font-bold">
        Eine kurze persönliche Nachricht für dich
      </h2>
      <div className="mt-4 overflow-hidden rounded-xl border border-gold/25">
        {playing ? (
          <iframe
            title="Persönliche Nachricht zu deinem Praxis-Wachstumsplan"
            src={`https://fast.wistia.net/embed/iframe/${mediaId}?autoPlay=true&seo=false&doNotTrack=true`}
            className="aspect-video w-full border-0"
            allow="autoplay; fullscreen"
            allowFullScreen
            referrerPolicy="no-referrer"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="flex min-h-28 w-full items-center justify-center gap-3 bg-navy px-5 py-7 text-sm font-semibold text-gold transition hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            <Play className="h-6 w-6 shrink-0" aria-hidden="true" />
            Persönliche Nachricht abspielen (lädt Wistia)
          </button>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Erst mit Klick auf Abspielen wird eine Verbindung zu Wistia hergestellt.
        Dabei werden Daten an den Videoanbieter übertragen. Mehr dazu in unserer{" "}
        <a href="/datenschutz" className="underline underline-offset-2">
          Datenschutzerklärung
        </a>
        .
      </p>
    </section>
  );
}

export default function DankePraxisWachstumsplan() {
  const [session] = useState(consumePrivateGrowthLink);
  const { status, error, refreshing, refresh } = useGrowthStatus(session);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  usePrivateGrowthMeta();
  const ready = status?.planStatus === "ready" && Boolean(status.plan);
  const generating = status?.planStatus === "generating";
  const failed = status?.planStatus === "failed";
  const submitted = Boolean(status && status.planStatus !== "draft");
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
  return (
    <>
      <SEO
        {...(SEO_CONFIG.dankePraxisWachstumsplan || {
          title: "Dein Praxis-Wachstumsplan – aktueller Stand | PhysioFreiheit",
          description:
            "Prüfe den aktuellen Stand deines angeforderten privaten Praxis-Wachstumsplans.",
        })}
      />
      <WachstumsplanLayout privatePage>
        {!session ? (
          <GrowthEmptyAccess />
        ) : (
          <div className="container mx-auto max-w-4xl pb-14 pt-7 sm:pt-10">
            <div className="mb-8 text-center">
              {submitted && (
                <CheckCircle2
                  className="mx-auto mb-4 h-10 w-10 text-gold"
                  aria-hidden="true"
                />
              )}
              <p className="text-xs font-bold uppercase tracking-[.16em] text-gold">
                Dein Praxis-Wachstumsplan
              </p>
              <h1 className="mt-3 text-2xl font-bold sm:text-4xl">
                {ready
                  ? "Dein Plan ist bereit."
                  : generating
                    ? "Danke! Dein individueller Maßnahmenplan wird gerade erstellt."
                    : failed
                      ? "Dein Plan konnte noch nicht erstellt werden."
                      : submitted
                        ? "Danke. Deine Angaben sind gespeichert."
                        : "Wir prüfen deine Abgabe."}
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {ready
                  ? "Lies deinen ersten Engpass, deine drei Hebel und den Startplan für die nächsten vier Wochen. Danach entscheidest du selbst, ob du Unterstützung möchtest."
                  : generating
                    ? "Wir berücksichtigen deine Angaben und gehen auf deine individuelle Praxis-Situation ein. Das dauert einen Moment. Dein Plan erscheint hier, sobald seine Erstellung bestätigt ist."
                    : failed
                      ? "Deine bestätigte Abgabe bleibt gespeichert. Du musst den Fragebogen nicht erneut ausfüllen. Unten kannst du den fehlgeschlagenen Schritt erneut anfragen."
                      : submitted
                        ? "Deine Abgabe ist bestätigt. Wir prüfen den aktuellen Stand deines Plans. Erstellung und WhatsApp-Auslieferung werden getrennt bestätigt."
                        : "Wir zeigen eine erfolgreiche Abgabe erst, wenn sie bestätigt ist. Bitte fülle den Fragebogen nicht vorsorglich noch einmal aus."}
              </p>
            </div>
            <div className="space-y-5">
              {error && (
                <GrowthError retry={() => void refresh()} retrying={refreshing}>
                  {error}
                </GrowthError>
              )}
              {ready ? (
                <section className="rounded-2xl border border-gold/35 bg-gradient-to-br from-card to-navy p-6 sm:p-8">
                  <p className="text-xs font-bold uppercase tracking-[.15em] text-gold">
                    Dein erster Prüfbereich
                  </p>
                  <h2 className="mt-3 text-xl font-bold sm:text-2xl">
                    {status!.plan!.bottleneck.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {status!.plan!.bottleneck.reason}
                  </p>
                  <Link
                    href={growthNavigationUrl(GROWTH_RESULT_URL, session)}
                    className={`${growthPrimary} mt-6 w-full`}
                  >
                    Meinen privaten Praxis-Wachstumsplan ansehen{" "}
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Im Browser lesen und bei Bedarf über die Druckfunktion
                    sichern.
                  </p>
                </section>
              ) : failed ? (
                <GrowthError>
                  Die Erstellung deines Plans ist noch nicht erfolgreich
                  abgeschlossen. Deine bestätigte Abgabe bleibt gespeichert. Du
                  musst nicht erneut starten.
                </GrowthError>
              ) : status?.planStatus === "draft" ? (
                <section className="rounded-xl border border-border bg-card/40 p-6">
                  <h2 className="text-lg font-bold">
                    Noch keine bestätigte Abgabe
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Dein Fragebogen ist begonnen, aber die finale Abgabe ist
                    noch nicht bestätigt. Prüfe deinen Stand im ursprünglichen
                    Tab.
                  </p>
                  <a
                    href="/praxis-wachstumsplan/start"
                    className={`${growthSecondary} mt-5`}
                  >
                    Zum erhaltenen Fragebogen{" "}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </section>
              ) : generating ? (
                <section
                  role="status"
                  className="rounded-2xl border border-border bg-card/40 p-6 text-center sm:p-8"
                >
                  <div
                    role="progressbar"
                    aria-label="Individueller Maßnahmenplan wird erstellt"
                    aria-valuetext="Erstellung läuft; noch kein bestätigter Abschluss"
                    className="h-2 overflow-hidden rounded-full bg-white/10"
                  >
                    <div className="mx-auto h-full w-1/3 rounded-full bg-gold/70 motion-safe:animate-pulse" />
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    Die Erstellung läuft. Diese Seite prüft den tatsächlichen
                    Stand automatisch. Du musst nichts erneut absenden.
                  </p>
                </section>
              ) : (
                <GrowthWorking title="Wir prüfen den aktuellen Stand.">
                  Ein fertiger Plan wird erst angezeigt, wenn seine Erstellung
                  bestätigt ist und er hier verfügbar ist. Du musst den
                  Fragebogen nicht erneut ausfüllen.
                </GrowthWorking>
              )}
              {submitted && (
                <>
                  <GrowthThankyouVideo />
                  <section className="rounded-2xl border border-gold/30 bg-gradient-to-br from-card to-navy p-6 sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-[.15em] text-gold">
                      Dein freiwilliger nächster Schritt
                    </p>
                    <h2 className="mt-3 text-xl font-bold sm:text-2xl">
                      Deinen Wachstumsplan gemeinsam anschauen.
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      Wir schauen uns deinen Wachstumsplan gemeinsam an und
                      prüfen in einem kurzen Telefonat, ob und wie wir dich bei
                      der Umsetzung unterstützen können.
                    </p>
                    {status?.plan?.decisionInvite && (
                      <p className="mt-4 rounded-lg border border-gold/20 bg-gold/5 p-3 text-sm leading-relaxed text-foreground">
                        {status.plan.decisionInvite}
                      </p>
                    )}
                    <a
                      href={GROWTH_BOOKING_URL}
                      referrerPolicy="no-referrer"
                      className={`${growthSecondary} mt-5 w-full`}
                    >
                      Jetzt kostenlose Praxisanalyse buchen{" "}
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      Kostenlose Praxisanalyse · Die Buchung ist freiwillig.
                      Deinen Plan erhältst du auch ohne Termin. Deine Abgabe ist
                      keine Einwilligung zu weiteren Anrufen.
                    </p>
                  </section>
                </>
              )}
              <GrowthProgress status={status} />
              {status && <GrowthDelivery status={status} />}
              {canRetry && (
                <section className="rounded-xl border border-border bg-card/30 p-5">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Ein bestätigter Verarbeitungsschritt ist fehlgeschlagen.
                    Eine Wiederholung verwendet deinen bestehenden Vorgang; der
                    Fragebogen wird nicht neu angelegt.
                  </p>
                  <button
                    type="button"
                    onClick={() => void retry()}
                    disabled={retrying}
                    className={`${growthSecondary} mt-4`}
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    {retrying
                      ? "Wiederholung wird angefragt …"
                      : "Fehlgeschlagenen Schritt erneut anfragen"}
                  </button>
                  {retryError && (
                    <div className="mt-4">
                      <GrowthError
                        retry={() => void refresh()}
                        retrying={refreshing}
                      >
                        {retryError}
                      </GrowthError>
                    </div>
                  )}
                </section>
              )}
            </div>
            <div className="mt-10">
              <GrowthProof compact />
            </div>
          </div>
        )}
      </WachstumsplanLayout>
    </>
  );
}
