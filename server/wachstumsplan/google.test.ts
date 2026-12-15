import { afterEach, describe, it, expect, vi } from "vitest";
import {
  EMPTY_GROWTH_ANSWERS,
  type WebsiteAnalysis,
} from "../../shared/wachstumsplan";
import { enrichGoogleProfile } from "./google";
const a: WebsiteAnalysis = {
  website: "https://praxis.example/",
  pages: [],
  facts: [],
  services: [],
  decisionMakers: [],
  teamObserved: null,
  reviews: null,
  visibility: { google: "Nicht gemessen", ai: "Nicht gemessen" },
  notes: [],
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("Google profile identity", () => {
  const setup = () => {
    vi.stubEnv("MANUS_API_URL", "https://proxy.example");
    vi.stubEnv("MANUS_API_KEY", "isolated-key");
  };
  it("only adopts live ratings when actual website matches", async () => {
    setup();
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: "OK", results: [{ place_id: "test" }] })
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "OK",
            result: {
              name: "Testpraxis",
              website: "https://www.praxis.example/",
              rating: 4.8,
              user_ratings_total: 17,
              url: "https://maps.google.com/test",
            },
          })
        )
      );
    vi.stubGlobal("fetch", f);
    const result = await enrichGoogleProfile(a, {
      ...EMPTY_GROWTH_ANSWERS,
      practiceName: "Testpraxis",
      location: "Testort",
      website: a.website,
    });
    expect(result.reviews?.average).toBe(4.8);
    expect(result.reviews?.origin).toBe("Google");
    expect(result.visibility.google).toContain("nicht gemessen");
    expect(result.visibility.ai).toBe("Nicht gemessen");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("does not adopt unrelated clinic ratings", async () => {
    setup();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ status: "OK", results: [{ place_id: "test" }] })
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              status: "OK",
              result: {
                website: "https://other.example",
                rating: 5,
                user_ratings_total: 999,
              },
            })
          )
        )
    );
    const result = await enrichGoogleProfile(a, {
      ...EMPTY_GROWTH_ANSWERS,
      website: a.website,
    });
    expect(result.reviews).toBeNull();
    expect(result.notes.join(" ")).toContain("nicht eindeutig");
  });
  it("upstream errors preserve original observations and unknown visibility", async () => {
    setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("denied", { status: 403 }))
    );
    const result = await enrichGoogleProfile(a, {
      ...EMPTY_GROWTH_ANSWERS,
      website: a.website,
    });
    expect(result.reviews).toBeNull();
    expect(result.visibility).toEqual(a.visibility);
  });
});
