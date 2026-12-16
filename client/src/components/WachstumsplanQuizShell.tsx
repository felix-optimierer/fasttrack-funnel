import { Children, type ReactNode } from "react";
import { Star } from "lucide-react";
import { ASSETS } from "@/lib/site";

export function WachstumsplanQuizShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-navy-deep text-foreground">
      <header className="mx-auto flex w-full max-w-lg items-center px-4 py-1 sm:py-3">
        <a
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

/** All faces are the seven supplied original customer photos; no remote widget. */
export function QuizSocialProof() {
  return (
    <aside
      data-growth-quiz-proof
      aria-label="Kundenbewertungen"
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
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="flex gap-0.5 text-gold" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <Star key={index} className="h-3 w-3 fill-current" />
          ))}
        </span>
        <span>Über 80 5-Sterne-Bewertungen</span>
      </p>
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

export function QuizDetails({
  children,
  title = "Hinweise zu dieser Frage",
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <details className="text-xs leading-relaxed text-muted-foreground">
      <summary className="cursor-pointer py-1 text-gold underline-offset-2 hover:underline">
        {title}
      </summary>
      <div className="mt-1 space-y-2">{children}</div>
    </details>
  );
}
