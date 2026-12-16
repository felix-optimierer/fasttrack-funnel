export const GROWTH_QUIZ_EXPERT_FRAME =
  "https://widget.trustmarkt.de/embed/v1/render/aBXAObVRjrMnR1WYGny4/P4pa5dXEvxnO2AgmeW3b";

export function supportsGrowthQuizExpertFrame(hostname: string) {
  return hostname === "go.physiofreiheit.de";
}

/** No provider loader script executes in the quiz. Preview origins are not provider-approved. */
export function GrowthQuizExpertProof() {
  if (
    typeof window !== "undefined" &&
    !supportsGrowthQuizExpertFrame(window.location.hostname)
  ) {
    return (
      <a
        data-growth-quiz-expert-proof
        href="https://expertenmarkt.de/experte/bewegungsoptimierer-gmbh-bechhofen"
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-muted-foreground underline underline-offset-2"
      >
        Echte Bewertungen auf Expertenmarkt ansehen
      </a>
    );
  }
  return (
    <div
      data-growth-quiz-expert-proof
      className="relative mx-auto h-[101px] w-[144px] overflow-hidden"
      aria-label="Aktuelle Bewertungen auf Expertenmarkt"
    >
      <iframe
        title="Echte PhysioFreiheit-Bewertungen auf Expertenmarkt"
        src={GROWTH_QUIZ_EXPERT_FRAME}
        width={240}
        height={168}
        referrerPolicy="origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        className="origin-top-left scale-[0.6] border-0"
      />
    </div>
  );
}
