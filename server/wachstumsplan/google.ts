import type {
  GrowthAnswers,
  WebsiteAnalysis,
} from "../../shared/wachstumsplan";
import { ENV } from "../_core/env";
type GooglePlace = {
  name?: string;
  place_id?: string;
  website?: string;
  url?: string;
  rating?: number;
  user_ratings_total?: number;
  formatted_address?: string;
};
function host(value: string) {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}
export async function enrichGoogleProfile(
  analysis: WebsiteAnalysis,
  answers: GrowthAnswers
): Promise<WebsiteAnalysis> {
  const base = process.env.MANUS_API_URL || ENV.forgeApiUrl;
  const key = process.env.MANUS_API_KEY || ENV.forgeApiKey;
  if (!base || !key) return analysis;
  async function get(
    path: string,
    params: Record<string, string>
  ): Promise<any> {
    const url = new URL(
      `${base.replace(/\/$/, "")}/v1/maps/proxy/maps/api/place/${path}/json`
    );
    Object.entries({ ...params, key, language: "de" }).forEach(([k, v]) =>
      url.searchParams.set(k, v)
    );
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Google-Profilabfrage nicht verfügbar");
    const text = await response.text();
    if (text.length > 300000) throw new Error("Google-Antwort zu groß");
    const data = JSON.parse(text);
    if (data.status !== "OK")
      throw new Error("Kein eindeutig zugeordnetes Google-Profil");
    return data;
  }
  try {
    const search = await get("textsearch", {
      query: `${answers.practiceName} ${answers.location}`.slice(0, 450),
    });
    const first: GooglePlace | undefined = search.results?.[0];
    if (!first?.place_id) return analysis;
    const data = await get("details", {
      place_id: first.place_id,
      fields: "name,website,url,rating,user_ratings_total,formatted_address",
    });
    const place: GooglePlace = data.result;
    if (!place.website || host(place.website) !== host(answers.website))
      return {
        ...analysis,
        notes: [
          ...analysis.notes,
          "Das Google-Suchergebnis konnte nicht eindeutig deiner Website zugeordnet werden. Es werden keine fremden Bewertungen übernommen.",
        ],
      };
    // Exact website ownership match; search order is not a local keyword ranking.
    const source =
      place.url &&
      (host(place.url) === "google.com" ||
        host(place.url).endsWith(".google.com"))
        ? place.url
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name || answers.practiceName)}&query_place_id=${encodeURIComponent(first.place_id)}`;
    const average =
      typeof place.rating === "number" && place.rating >= 0 && place.rating <= 5
        ? place.rating
        : null;
    const count =
      typeof place.user_ratings_total === "number" &&
      Number.isInteger(place.user_ratings_total) &&
      place.user_ratings_total >= 0
        ? place.user_ratings_total
        : null;
    return {
      ...analysis,
      facts: [
        ...analysis.facts,
        {
          label: "Google-Unternehmensprofil",
          value: `${place.name || answers.practiceName}${place.formatted_address ? " · " + place.formatted_address : ""}`,
          source,
          confidence: "belegt",
        },
      ],
      reviews:
        average !== null || count !== null
          ? { average, count, source, origin: "Google" }
          : analysis.reviews,
      visibility: {
        ...analysis.visibility,
        google:
          "Ein Google-Unternehmensprofil wurde anhand der verknüpften Praxis-Website bestätigt. Die Position für lokale Suchbegriffe wurde nicht gemessen.",
      },
      notes: [
        ...analysis.notes,
        "Google-Profil und Bewertungen wurden live abgefragt. Bei mehreren Standorten bitte die ausgewiesene Adresse prüfen. Die Namenssuche ist keine Messung deines lokalen Keyword-Rankings.",
      ],
    };
  } catch {
    return {
      ...analysis,
      notes: [
        ...analysis.notes,
        "Die zusätzliche Google-Profilabfrage war nicht verfügbar oder lieferte kein eindeutig zugeordnetes Profil. Lokales Google-Ranking und KI-Nennungen werden nicht als gemessen dargestellt.",
      ],
    };
  }
}
