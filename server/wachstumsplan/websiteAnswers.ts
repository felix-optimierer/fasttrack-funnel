import type {
  GrowthAnswers,
  WebsiteAnalysis,
  WebsiteFact,
} from "../../shared/wachstumsplan";

/** Only adopt public statements from the same website that was actually crawled. */
function ownWebsiteFact(fact: WebsiteFact, analysis: WebsiteAnalysis): boolean {
  try {
    const source = new URL(fact.source);
    return (
      /^https?:$/.test(source.protocol) &&
      source.origin === new URL(analysis.website).origin
    );
  } catch {
    return false;
  }
}

export function enrichAnswersFromWebsite(
  answers: GrowthAnswers,
  analysis: WebsiteAnalysis | null
): GrowthAnswers {
  if (!analysis) return { ...answers };
  const facts = analysis.facts.filter(fact => ownWebsiteFact(fact, analysis));
  const places = Array.from(
    new Set(
      facts
        .filter(f => f.label === "Praxisort laut Website")
        .map(f => f.value.trim())
        .filter(Boolean)
    )
  );
  const siteCounts = Array.from(
    new Set(
      facts
        .filter(f => f.label === "Explizite Standortzahl laut Website")
        .map(f => Number(f.value))
        .filter(n => Number.isInteger(n) && n >= 1 && n <= 100)
    )
  );
  return {
    ...answers,
    // Never manufacture a location or assume a single branch from one found address.
    location: answers.location || places.join(" / ").slice(0, 200),
    sites: answers.sites ?? (siteCounts.length === 1 ? siteCounts[0] : null),
    // Public owners are already retained with source in analysis.decisionMakers.
    // A public title does not prove who must participate in an internal decision.
    coDecisionMakers: answers.coDecisionMakers || "",
  };
}
