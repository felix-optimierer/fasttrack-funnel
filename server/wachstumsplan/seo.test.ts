import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { renderGrowthSeo, isPrivateGrowthPath } from "./seo";
const base = readFileSync(
  new URL("../../client/index.html", import.meta.url),
  "utf8"
);
describe("Growth HTML access boundary", () => {
  it("provides crawlable LP content, route metadata and only public links", () => {
    const html = renderGrowthSeo(base, "/praxis-wachstumsplan");
    expect(html).toContain("<h1>Dein Praxis-Wachstumsplan</h1>");
    expect(html).toContain(
      'href="https://go.physiofreiheit.de/praxis-wachstumsplan"'
    );
    expect(html).toContain('content="index, follow"');
    expect(html).toContain("https://vt.physiofreiheit.de/tracker.js");
    expect(html).not.toContain("#id=");
  });
  for (const path of [
    "/praxis-wachstumsplan/start",
    "/danke-praxis-wachstumsplan",
    "/praxis-wachstumsplan/ergebnis",
  ]) {
    it(`removes replay/marketing before execution on ${path}`, () => {
      expect(isPrivateGrowthPath(path)).toBe(true);
      const html = renderGrowthSeo(base, path);
      expect(html).toContain('content="noindex, nofollow, noarchive"');
      expect(html).toContain('content="no-referrer"');
      expect(html).not.toContain("vt.physiofreiheit.de");
      expect(html).not.toContain("loadDeferredScripts");
      expect(html).not.toContain("cdn.taboola.com");
      expect(html).not.toContain("amplify.outbrain.com");
      expect(html).toContain('src="/src/main.tsx"');
    });
  }
  it("preserves unrelated existing pages", () => {
    expect(renderGrowthSeo(base, "/selbstzahler")).toBe(base);
    expect(isPrivateGrowthPath("/selbstzahler")).toBe(false);
  });
});

describe("Private aliases", () => {
  for (const path of [
    "/PRAXIS-WACHSTUMSPLAN/ERGEBNIS/",
    "/praxis-wachstumsplan/start/",
    "/DANKE-PRAXIS-WACHSTUMSPLAN",
    "/%70raxis-wachstumsplan/ergebnis/",
  ]) {
    it(path, () => {
      expect(isPrivateGrowthPath(path)).toBe(true);
      const html = renderGrowthSeo(base, path);
      expect(html).toContain("noindex, nofollow, noarchive");
      expect(html).not.toContain("vt.physiofreiheit.de");
      expect(html).not.toContain("loadDeferredScripts");
    });
  }
});
