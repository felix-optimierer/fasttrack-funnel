import type { DateRangeValue } from "@/components/DateRangePicker";
import { trpc } from "@/lib/trpc";
import { growthQuizPath, isGrowthQuizQuestionId } from "@shared/growthQuizTracking";

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const value = Date.parse(`${date}T00:00:00.000Z`);
  return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date
    ? value
    : NaN;
}

export function GrowthQuizFunnelStats({ dateRange }: { dateRange: DateRangeValue }) {
  const { startDate, endDate } = dateRange;
  const days = (utcDay(endDate) - utcDay(startDate)) / DAY_MS + 1;
  const validRange = Number.isFinite(days) && days >= 1;
  const enabled = validRange && days <= 90;
  const query = trpc.admin.getGrowthQuizFunnelCounts.useQuery(
    { startDate, endDate },
    { enabled, retry: false },
  );
  // Show only known public question slugs, never arbitrary URLs or additional response fields.
  const questions = query.data?.questions.filter(row => isGrowthQuizQuestionId(row.questionId));

  return (
    <section aria-labelledby="growth-quiz-stats-heading" className="rounded-2xl border border-border bg-card p-5">
      <h3 id="growth-quiz-stats-heading" className="text-sm font-bold uppercase tracking-wide text-foreground">
        Praxis-Wachstumsplan: Frageauswertung
      </h3>
      <p className="mt-2 text-xs text-muted-foreground">
        {startDate} – {endDate} · UTC, beide Tage eingeschlossen
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Eindeutige Tabs sind keine eindeutigen Personen. „Zuletzt gesehen“ zählt Tabs, bei denen diese Frage
        im gewählten Zeitraum die letzte beobachtete Frage war. Das ist nur ein Abbruch-Indiz, kein
        gesicherter Abbruch: Bedingte Fragen und Zurücknavigation können die Werte beeinflussen.
      </p>

      {!validRange ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          Bitte oben einen gültigen Zeitraum wählen (Startdatum vor oder gleich Enddatum). Die Frageauswertung wurde nicht abgefragt.
        </p>
      ) : !enabled ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          Die Frageauswertung unterstützt höchstens 90 Tage einschließlich Start- und Enddatum. Bitte den Zeitraum oben verkürzen. Für diesen Zeitraum wurde keine Frageauswertung abgefragt.
        </p>
      ) : query.isError ? (
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          Die Frageauswertung konnte nicht geladen werden. Es werden keine Zahlen angezeigt. Bitte oben aktualisieren oder erneut anmelden.
        </p>
      ) : query.isLoading ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Frageauswertung wird geladen…</p>
      ) : !questions ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Die Frageauswertung ist derzeit nicht verfügbar.</p>
      ) : questions.length === 0 ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Keine Fragedaten für den gewählten Zeitraum zurückgegeben.</p>
      ) : (
        <>
          {questions.every(row => row.views === 0 && row.visitors === 0 && row.lastQuestionVisitors === 0) && (
            <p className="mt-4 text-sm text-muted-foreground">Im gewählten Zeitraum wurden keine Frageaufrufe erfasst.</p>
          )}
          <div className="mt-4 max-h-96 overflow-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <caption className="sr-only">Aggregierte Frageaufrufe im Praxis-Wachstumsplan</caption>
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-3 py-2.5 font-semibold">Frage / Slug</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Ansichten</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Eindeutige Tabs</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Zuletzt gesehen (Tabs)</th>
                </tr>
              </thead>
              <tbody>
                {questions.map(row => (
                  <tr key={row.questionId} className="border-b border-border/40 hover:bg-secondary/30">
                    <th scope="row" className="px-3 py-2.5 font-normal">
                      <span className="font-semibold text-foreground">{row.questionId}</span>
                      <code className="mt-1 block text-[10px] text-muted-foreground">{growthQuizPath(row.questionId)}</code>
                    </th>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.views.toLocaleString("de-DE")}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{row.visitors.toLocaleString("de-DE")}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-gold">{row.lastQuestionVisitors.toLocaleString("de-DE")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
