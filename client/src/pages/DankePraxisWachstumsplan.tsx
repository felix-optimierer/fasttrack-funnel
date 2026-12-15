import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import { SEO } from "@/components/SEO";
import { SEO_CONFIG } from "@/lib/seo-config";
import {
  GROWTH_RESULT_URL,
  growthNavigationUrl,
  consumePrivateGrowthLink,
  friendlyGrowthError,
  growthRequest,
  useGrowthStatus,
  usePrivateGrowthMeta,
} from "@/lib/wachstumsplan";
import {
  GrowthBooking,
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

export default function DankePraxisWachstumsplan() {
  const [session] = useState(consumePrivateGrowthLink);
  const { status, error, refreshing, refresh } = useGrowthStatus(session);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  usePrivateGrowthMeta();
  const ready = status?.planStatus === "ready" && Boolean(status.plan);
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
                  : submitted
                    ? "Danke. Deine Angaben sind gespeichert."
                    : "Wir prüfen deine Abgabe."}
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {ready
                  ? "Lies deinen ersten Engpass, deine drei Hebel und den Startplan für die nächsten vier Wochen. Danach entscheidest du selbst, ob du Unterstützung möchtest."
                  : submitted
                    ? "Die Erstellung und die WhatsApp-Auslieferung sind getrennte Schritte. Hier siehst du den tatsächlich bestätigten Stand."
                    : "Wir zeigen eine erfolgreiche Abgabe erst, wenn sie bestätigt ist. Bitte fülle den Fragebogen nicht vorsorglich noch einmal aus."}
              </p>
            </div>
            <div className="space-y-5">
              <GrowthProgress status={status} />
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
              ) : status?.planStatus === "failed" ? (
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
              ) : (
                <GrowthWorking />
              )}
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
              <GrowthBooking decisionInvite={status?.plan?.decisionInvite} />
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
