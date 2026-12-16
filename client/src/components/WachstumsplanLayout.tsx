import type { ReactNode } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  LockKeyhole,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { Logo, Footer, TripleSeals } from "@/components/funnel";
import type { GrowthStatus } from "@shared/wachstumsplan";
import {
  GROWTH_BOOKING_URL,
  growthDeliveryCopy,
  safeWhatsAppUrl,
} from "@/lib/wachstumsplan";

export const GROWTH_NOTE =
  "Der Praxis-Wachstumsplan ist eine automatisiert erstellte wirtschaftliche Orientierung auf Basis deiner Angaben. Er ersetzt keine individuelle Steuer-, Rechts- oder medizinische Beratung. Berechnungen sind Szenarien, keine Ergebnisgarantien. Prüfe Zahlen und Empfehlungen vor der Umsetzung auf deine tatsächliche Praxis-Situation.";
export const growthPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#e3c75a] to-[#c9a227] px-6 py-3.5 text-center text-sm font-bold leading-snug text-navy shadow-lg shadow-black/20 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60 sm:text-base";
export const growthSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gold/35 bg-gold/5 px-5 py-3 text-center text-sm font-semibold text-gold transition hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:opacity-50";
export const growthInput =
  "mt-2 block min-h-12 w-full rounded-lg border border-white/20 bg-navy-deep px-3.5 py-3 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20 disabled:opacity-60";

export function WachstumsplanLayout({
  children,
  privatePage = false,
  compact = false,
}: {
  children: ReactNode;
  privatePage?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-navy-deep">
      <header className="container flex items-center justify-between gap-4 py-5 print:hidden">
        <a
          href="/praxis-wachstumsplan"
          aria-label="PhysioFreiheit – Praxis-Wachstumsplan"
        >
          <Logo />
        </a>
        <span className="inline-flex items-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
          <LockKeyhole className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
          {privatePage
            ? "Dein privater Plan"
            : compact
              ? "Kostenlos & unverbindlich"
              : "Für Physiopraxis-Inhaber"}
        </span>
      </header>
      <main className="flex-1">{children}</main>
      <div className="print:hidden">
        <Footer
          transactionalOnly={true}
          footnote={
            <p className="max-w-3xl text-[11px] leading-relaxed text-muted-foreground">
              {GROWTH_NOTE}
            </p>
          }
        />
      </div>
    </div>
  );
}
export function GrowthProof({
  compact = false,
  practiceCount = 200,
}: {
  compact?: boolean;
  practiceCount?: number;
}) {
  return (
    <div
      className={`mx-auto flex w-full flex-col items-center ${compact ? "max-w-xl gap-3" : "max-w-2xl gap-4"}`}
    >
      <TripleSeals />
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
        Dreifach TÜV-zertifiziert · {practiceCount}+ begleitete Physiopraxen
      </p>
    </div>
  );
}
export function GrowthError({
  children,
  retry,
  retrying = false,
}: {
  children: ReactNode;
  retry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300/30 bg-amber-300/5 p-4 text-sm leading-relaxed text-amber-100"
    >
      <p>{children}</p>
      {retry && (
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="mt-3 inline-flex min-h-10 items-center gap-2 font-semibold underline underline-offset-4"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retrying ? "Wird geprüft …" : "Erneut prüfen"}
        </button>
      )}
    </div>
  );
}
export function GrowthEmptyAccess() {
  return (
    <section className="container mx-auto max-w-2xl py-14 text-center">
      <LockKeyhole
        className="mx-auto mb-6 h-10 w-10 text-gold"
        aria-hidden="true"
      />
      <h1 className="text-2xl font-bold sm:text-3xl">Dein Plan ist privat.</h1>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        Öffne deinen ursprünglichen privaten Planlink oder kehre in den Tab
        zurück, in dem du den Fragebogen ausgefüllt hast. Ohne diesen Zugang
        können wir deinen Plan nicht anzeigen.
      </p>
      <a
        href="/praxis-wachstumsplan/start"
        className={`${growthSecondary} mt-7`}
      >
        Zum Fragebogen <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}
export function GrowthProgress({ status }: { status: GrowthStatus | null }) {
  const stages = [
    {
      label: "Angaben gespeichert",
      done: Boolean(status && status.planStatus !== "draft"),
    },
    {
      label: "Plan erstellt",
      done: status?.planStatus === "ready" && Boolean(status.plan),
    },
    {
      label: "WhatsApp zugestellt",
      done: status?.deliveryStatus === "delivered",
    },
  ];
  return (
    <ol
      className="grid gap-3 rounded-xl border border-border bg-card/40 p-4 sm:grid-cols-3"
      aria-label="Fortschritt deines Plans"
    >
      {stages.map(({ label, done }, index) => (
        <li
          key={label}
          className="flex items-center gap-2 text-xs sm:flex-col sm:text-center"
        >
          {done ? (
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-gold"
              aria-hidden="true"
            />
          ) : (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/20 text-[10px] text-muted-foreground">
              {index + 1}
            </span>
          )}
          <span className={done ? "text-foreground" : "text-muted-foreground"}>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
export function GrowthDelivery({ status }: { status: GrowthStatus }) {
  const copy = growthDeliveryCopy(status.deliveryStatus);
  const chat = safeWhatsAppUrl(status.whatsappChatUrl);
  return (
    <section className="rounded-2xl border border-border bg-card/40 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <MessageCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-gold"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-base font-bold">{copy.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {copy.text}
          </p>
        </div>
      </div>
      {chat && (
        <a
          href={chat}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-3 text-center text-sm font-bold text-[#052b15] transition hover:bg-[#4bdf81] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25D366]"
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          WhatsApp-Chat selbst öffnen{" "}
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      )}
      {chat && (
        <p className="mt-2 text-xs text-muted-foreground">
          Der Button öffnet einen Chat. Eine Nachricht sendest du selbst.
        </p>
      )}
    </section>
  );
}
export function GrowthBooking({ decisionInvite }: { decisionInvite?: string }) {
  return (
    <section className="rounded-2xl border border-gold/30 bg-gradient-to-br from-card to-navy p-6 sm:p-8 print:hidden">
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-gold">
        Dein freiwilliger nächster Schritt
      </p>
      <h2 className="mt-3 text-xl font-bold sm:text-2xl">
        Deinen Plan gemeinsam auf deine Praxis zuschneiden.
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Besprich deinen wichtigsten Hebel in einer kostenlosen Praxisanalyse. Du
        buchst nur, wenn du Unterstützung möchtest.
      </p>
      {decisionInvite && (
        <p className="mt-4 rounded-lg border border-gold/20 bg-gold/5 p-3 text-sm leading-relaxed text-foreground">
          {decisionInvite}
        </p>
      )}
      <a href={GROWTH_BOOKING_URL} className={`${growthPrimary} mt-5 w-full`}>
        Jetzt kostenlose Praxisanalyse buchen{" "}
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </a>
    </section>
  );
}
export function GrowthWorking({
  title = "Dein Plan wird erstellt.",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <section
      className="rounded-2xl border border-border bg-card/40 p-6 text-center sm:p-9"
      role="status"
    >
      <Loader2
        className="mx-auto h-8 w-8 text-gold motion-safe:animate-spin"
        aria-hidden="true"
      />
      <h2 className="mt-5 text-xl font-bold">{title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {children ||
          "Wir prüfen den aktuellen Stand. Ein fertiger Plan wird erst angezeigt, wenn seine Erstellung bestätigt ist. Du musst den Fragebogen nicht erneut ausfüllen."}
      </p>
      <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
        Diese Seite prüft den Fortschritt automatisch.
      </p>
    </section>
  );
}
export function GrowthCheck({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <Check className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}
