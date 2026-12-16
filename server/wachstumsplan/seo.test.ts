import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { renderGrowthSeo, isPrivateGrowthPath } from "./seo";
import { SEO_CONFIG } from "../../client/src/lib/seo-config";
const base = readFileSync(
  new URL("../../client/index.html", import.meta.url),
  "utf8"
);
describe("Growth HTML access boundary", () => {
  it("provides crawlable LP content, route metadata and only public links", () => {
    const html = renderGrowthSeo(base, "/praxis-wachstumsplan");
    expect(html).toContain(
      "<h1>Finde in 90 Sekunden deine 3 individuellen Hebel für mehr Gewinn bei weniger Behandlungsstunden.</h1>"
    );
    expect(html).toContain("PhysioFreiheit-System");
    expect(html).toContain("über 270 betreuten Praxen");
    expect(html).toContain("Nach über 270 betreuten Praxen wissen wir genau was wann zu tun ist. Beantworte ein paar Fragen und erhalte Klarheit mit einem persönlichen Wachstumsplan für deinen aktuellen Engpass durch unser PhysioFreiheit-System");
    expect(html).toContain(
      'href="https://go.physiofreiheit.de/praxis-wachstumsplan"'
    );
    expect(html).toContain('content="index, follow"');
    expect(html).toContain("https://vt.physiofreiheit.de/tracker.js");
    expect(html).not.toContain("#id=");
  });
  it("uses the new LP description consistently across server and client metadata", () => {
    const html = renderGrowthSeo(base, "/praxis-wachstumsplan");
    const description =
      "Erhalte deinen persönlichen Wachstumsplan für deinen aktuellen Engpass auf Basis des PhysioFreiheit-Systems. Mit Erfahrung aus über 270 betreuten Praxen.";
    expect(SEO_CONFIG.praxisWachstumsplan.description).toBe(description);
    for (const key of [
      "description",
      "og:description",
      "twitter:description",
    ]) {
      expect(html).toMatch(
        new RegExp(
          `<meta\\s+(?:name|property)="${key}"\\s+content="${description}"`
        )
      );
    }
  });
  it("keeps the confirmed headline but omits the former duration and booking hints", () => {
    const html = renderGrowthSeo(base, "/praxis-wachstumsplan");
    const content = html.match(
      /<article class="seo-growth-content"[\s\S]*?<\/article>/
    )?.[0];
    expect(content).toBeDefined();
    expect(content).toContain(
      "Finde in 90 Sekunden deine 3 individuellen Hebel"
    );
    expect(content).not.toMatch(/6\s*[–-]\s*9\s*Minuten/i);
    expect(content).not.toMatch(
      /Praxisanalyse|\bbuchen\b|persönliche(?:s|n)? Gespräch/i
    );
    expect(content).not.toContain("200+");
    for (const config of [
      SEO_CONFIG.praxisWachstumsplan,
      SEO_CONFIG.praxisWachstumsplanStart,
      SEO_CONFIG.dankePraxisWachstumsplan,
      SEO_CONFIG.praxisWachstumsplanErgebnis,
    ]) {
      expect(config.description).not.toMatch(
        /90\s*Sekunden|6\s*[–-]\s*9\s*Minuten|Praxisanalyse|\bbuchen\b/i
      );
    }
    expect(renderGrowthSeo(base, "/danke-praxis-wachstumsplan")).toContain(
      `content="${SEO_CONFIG.dankePraxisWachstumsplan.description}"`
    );
  });
  for (const path of [
    "/praxis-wachstumsplan/start",
    "/danke-praxis-wachstumsplan",
    "/praxis-wachstumsplan/ergebnis",
    "/praxis-wachstumsplan/start/teamSize",
    "/praxis-wachstumsplan/start/contact-email",
    "/praxis-wachstumsplan/start/untrusted/arbitrary",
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
  it("does not reflect private suffixes, queries or fragments into metadata", () => {
    const html = renderGrowthSeo(base, "/praxis-wachstumsplan/start/not-an-answer?email=secret@example.test#token=secret");
    expect(html).toContain('href="https://go.physiofreiheit.de/praxis-wachstumsplan/start"');
    expect(html).not.toContain("not-an-answer");
    expect(html).not.toContain("secret");
  });
  it("reuses existing no-store, no-referrer and noindex response boundaries", () => {
    const middleware = readFileSync(new URL("../_core/vite.ts", import.meta.url), "utf8");
    expect(middleware.match(/if \(isPrivateGrowthPath\(pathname\)\)/g)).toHaveLength(2);
    expect(middleware.match(/"Cache-Control":"no-store, private"/g)).toHaveLength(2);
    expect(middleware.match(/"Referrer-Policy":"no-referrer"/g)).toHaveLength(2);
    expect(middleware.match(/"X-Robots-Tag":"noindex, nofollow"/g)).toHaveLength(2);
  });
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
    "/PRAXIS-WACHSTUMSPLAN/START/TEAMSIZE/",
    "/praxis-wachstumsplan/start/%63ontact-email",
    "/praxis-wachstumsplan/start/%2fprivate",
    "/praxis-wachstumsplan/start/teamSize?secret=yes#private",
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
