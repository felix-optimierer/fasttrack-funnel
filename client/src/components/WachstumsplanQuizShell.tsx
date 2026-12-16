import { Children, type ReactNode } from "react";
import { Star } from "lucide-react";
import { ASSETS } from "@/lib/site";
import { GrowthQuizExpertProof } from "./GrowthQuizExpertProof";

export function WachstumsplanQuizShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-navy-deep text-foreground">
      <header
        data-growth-quiz-header
        className="flex w-full items-center justify-center px-4 py-1 sm:py-3"
      >
        <a
          data-growth-quiz-logo
          href="/praxis-wachstumsplan"
          aria-label="PhysioFreiheit – zurück zur Übersicht"
          className="inline-flex min-h-7 items-center text-base font-semibold tracking-tight focus-visible:outline-gold"
        >
          <img
            src={ASSETS.logo}
            alt="PhysioFreiheit"
            width={400}
            height={125}
            className="h-6 w-auto object-contain sm:h-7"
          />
        </a>
      </header>
      <main className="flex flex-1 items-center px-4 sm:py-5">
        <div className="mx-auto w-full max-w-[480px]">{children}</div>
      </main>
      <footer className="flex justify-center gap-5 px-4 text-xs text-muted-foreground sm:py-2">
        <a
          href="/impressum"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-6 items-center hover:text-foreground"
        >
          Impressum
        </a>
        <a
          href="/datenschutz"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-6 items-center hover:text-foreground"
        >
          Datenschutz
        </a>
      </footer>
    </div>
  );
}

/** Seven supplied original photos; only the explicitly requested isolated public frame is remote. */
export function QuizSocialProof({
  viewIndex = 0,
  expert = false,
}: {
  viewIndex?: number;
  expert?: boolean;
}) {
  const variant = ((viewIndex % 5) + 5) % 5;
  const text = [
    "Über 80 5-Sterne-Bewertungen",
    "Über 270 betreute Praxisinhaber",
    "Dreifach TÜV-zertifiziert",
    "Über 8.340 Menschen bei Live-Events von Felix & Robin",
    "32 Video-Fallstudien von Praxisinhabern",
  ][variant];
  return (
    <aside
      data-growth-quiz-proof
      data-growth-quiz-proof-variant={variant}
      aria-label="PhysioFreiheit Kunden und Qualität"
      className="mt-2 flex flex-col items-center gap-1 text-center"
    >
      <div className="flex -space-x-2" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <img
            key={index}
            src={`/images/wachstumsplan-kunden-${index + 1}.webp`}
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 rounded-full border-2 border-navy-deep object-cover"
          />
        ))}
      </div>
      {expert ? (
        <GrowthQuizExpertProof />
      ) : (
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {variant === 0 && (
            <span
              data-growth-quiz-proof-stars
              className="flex gap-0.5 text-gold"
              aria-hidden="true"
            >
              {Array.from({ length: 5 }, (_, index) => (
                <Star key={index} className="h-3 w-3 fill-current" />
              ))}
            </span>
          )}
          <span>{text}</span>
        </p>
      )}
    </aside>
  );
}

/** Do not leave empty grid wrappers/spacing when sibling fields are on other display pages. */
export function QuizFields({ children }: { children: ReactNode }) {
  const fields = Children.toArray(children);
  return fields.length ? (
    <div className="grid min-w-0 gap-3">{fields}</div>
  ) : null;
}

/** Every answer for this question is visible on the same page; no dropdown or subpages. */
export function SimpleSelectionCards({
  name,
  label,
  options,
  value,
  onSelect,
  error,
}: {
  name: string;
  label: string;
  options: readonly (readonly [string, string])[];
  value: string | undefined;
  onSelect: (value: string) => void;
  error?: string;
}) {
  return (
    <fieldset
      id={`growth-${name}`}
      data-growth-quiz-single={name}
      className={name === "selfBottleneck" ? "space-y-0.5" : "space-y-1"}
    >
      <legend className="sr-only">{label}</legend>
      {options.map(([option, text]) => (
        <label
          key={option}
          data-growth-quiz-choice={name}
          className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border text-sm ${name === "selfBottleneck" ? "px-2 py-1 leading-4 sm:px-3 sm:py-1.5 sm:leading-snug" : "px-3 py-1.5 leading-snug"} transition ${value === option ? "border-gold bg-gold/10" : "border-white/15 bg-navy-deep/40 hover:border-gold/40"}`}
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onClick={() => {
              if (value === option) onSelect(option);
            }}
            onChange={() => onSelect(option)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `growth-${name}-error` : undefined}
            className="h-4 w-4 shrink-0 accent-gold"
          />
          <span className="min-w-0 flex-1">{text}</span>
        </label>
      ))}
      {error && (
        <p
          id={`growth-${name}-error`}
          role="alert"
          className="col-span-2 text-xs text-amber-200"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
