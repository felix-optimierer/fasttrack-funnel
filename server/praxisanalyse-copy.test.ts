import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const state = vi.hoisted(() => ({ search: "", pageView: vi.fn(), seo: vi.fn() }));
vi.mock("wouter", () => ({ useLocation: () => ["/termin", vi.fn()], useSearch: () => state.search }));
vi.mock("@/hooks/usePageView", () => ({ usePageView: state.pageView }));
vi.mock("@/hooks/useTrackingData", () => ({ useTrackingData: () => ({}) }));
vi.mock("@/lib/trpc", () => ({ trpc: { leads: { create: { useMutation: () => ({ isPending: false }) } } } }));
// Observe the actual SEO inputs without executing DOM effects. SSR also leaves
// page effects (tracking, Calendly and Wistia loading) unexecuted.
vi.mock("@/components/SEO", () => ({ SEO: (props: unknown) => { state.seo(props); return null; } }));

import Termin from "../client/src/pages/Termin";
import WebseiteTermin from "../client/src/pages/WebseiteTermin";
import KiReportTermin from "../client/src/pages/KiReportTermin";
import ExitPlanTermin from "../client/src/pages/ExitPlanTermin";
import DankeKiReport from "../client/src/pages/DankeKiReport";
import DankeExitPlan from "../client/src/pages/DankeExitPlan";
import DankeSelbstzahler from "../client/src/pages/DankeSelbstzahler";
import DankeTermin from "../client/src/pages/DankeTermin";
import KiReport from "../client/src/pages/KiReport";
import ExitPlan from "../client/src/pages/ExitPlan";
import Anleitung from "../client/src/pages/Anleitung";
import { SEO_CONFIG } from "../client/src/lib/seo-config";

const OFFER = /kostenlose Praxisanalyse/i;
const OLD_OFFER = /\b(?:KI[\s\p{Pd}]*prax(?:is|s)[\s\p{Pd}]*analyse|1:1[\s\p{Pd}]*(?:KI[\s\p{Pd}]*)?prax(?:is|s)[\s\p{Pd}]*analyse|prax(?:is|s)[\s\p{Pd}]+analyse)\b/iu;
const CTA = "Jetzt kostenlose Praxisanalyse buchen";
const CALENDLY_URL = "https://calendly.com/d/d3f9-kc7-rc3/kostenloses-ki-analysegesprach";
const root = path.resolve(import.meta.dirname, "..");
const source = (page: string) => readFileSync(path.join(root, "client/src/pages", `${page}.tsx`), "utf8");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const render = (Page: ComponentType) => renderToStaticMarkup(createElement(Page));

beforeEach(() => {
  state.search = "";
  state.pageView.mockClear();
  state.seo.mockClear();
});

describe("kostenlose Praxisanalyse", () => {
  const pages: [string, ComponentType, string | null][] = [
    ["Termin", Termin, "termin"],
    ["WebseiteTermin", WebseiteTermin, "webseite-termin"],
    ["KiReportTermin", KiReportTermin, "ki-report-termin"],
    ["ExitPlanTermin", ExitPlanTermin, "exit-plan-termin"],
    ["DankeKiReport", DankeKiReport, "danke-ki-report"],
    ["DankeExitPlan", DankeExitPlan, "danke-exit-plan"],
    ["DankeSelbstzahler", DankeSelbstzahler, "danke-selbstzahler"],
    ["DankeTermin", DankeTermin, null],
    ["KiReport", KiReport, "ki-report"],
    ["ExitPlan", ExitPlan, "exit-plan"],
    ["Anleitung", Anleitung, "vsl"],
  ];

  it.each(pages)("renders the consistent offer on %s without changing tracking", (_name, Page, trackingSource) => {
    const visible = text(render(Page));
    expect(visible).toMatch(OFFER);
    expect(visible).not.toMatch(OLD_OFFER);
    if (trackingSource) expect(state.pageView).toHaveBeenCalledWith(trackingSource);
    else expect(state.pageView).not.toHaveBeenCalled();
    for (const [seo] of state.seo.mock.calls) {
      expect(`${seo.title} ${seo.description}`).not.toMatch(OLD_OFFER);
    }
  });

  it.each([
    ["DankeKiReport", DankeKiReport],
    ["DankeExitPlan", DankeExitPlan],
    ["DankeSelbstzahler", DankeSelbstzahler],
    ["Anleitung", Anleitung],
  ] as [string, ComponentType][])("uses the exact booking CTA on %s", (_name, Page) => {
    const html = render(Page);
    const ctas = Array.from(html.matchAll(/<(?:button|a)\b[^>]*>([\s\S]*?)<\/(?:button|a)>/g), ([, content]) => text(content).trim());
    expect(ctas).toContain(CTA);
    expect(ctas.filter(label => /Praxisanalyse|Termin sichern/i.test(label)).every(label => label === CTA)).toBe(true);
  });

  it.each(["", "quelle=ki-report", "quelle=exit-plan", "quelle=selbstzahler"])("preserves booking and contextual SEO for query '%s'", (search) => {
    state.search = search;
    const html = render(Termin);
    expect(html).toContain(CALENDLY_URL);
    expect(text(html)).toContain("Buche jetzt deine kostenlose Praxisanalyse");
    expect(state.seo).toHaveBeenCalledWith(expect.objectContaining({
      title: "Kostenlose Praxisanalyse buchen | PhysioFreiheit",
      canonical: "https://go.physiofreiheit.de/termin",
    }));
    expect(state.seo.mock.calls[0][0].description).toContain("kostenlose Praxisanalyse");
    if (search === "quelle=selbstzahler") {
      expect(html).toContain("?utm_source=funnel&amp;utm_campaign=selbstzahler");
      expect(state.seo.mock.calls[0][0].description).toContain("Selbstzahler-Strategie");
    } else {
      expect(html).not.toContain("utm_campaign=selbstzahler");
      expect(state.seo.mock.calls[0][0].description).toContain("mit KI");
    }
  });

  it("uses the new offer throughout central SEO while retaining canonicals and KI content", () => {
    for (const config of Object.values(SEO_CONFIG)) {
      expect(`${config.title} ${config.description}`).not.toMatch(OLD_OFFER);
    }
    for (const [key, route] of [
      ["webseiteTermin", "webseite-termin"],
      ["kiReportTermin", "ki-report-termin"],
      ["exitPlanTermin", "exit-plan-termin"],
    ]) {
      expect(SEO_CONFIG[key].title).toMatch(OFFER);
      expect(SEO_CONFIG[key].description).toMatch(OFFER);
      expect(SEO_CONFIG[key].canonical).toBe(`https://go.physiofreiheit.de/${route}`);
    }
    expect(SEO_CONFIG.dankeTermin.description).toMatch(OFFER);
    expect(SEO_CONFIG.kiReport.title).toContain("KI-Report 2026");
    expect(SEO_CONFIG.traumwebseite.title).toContain("KI-Agent");
    expect(SEO_CONFIG.kiReportTermin.description).toContain("KI-Strategien");
  });

  it("retains report, agent and video content and technical embedding identifiers", () => {
    const report = text(render(KiReport));
    expect(report).toContain("7 getestete KI-Agenten Prompts speziell für Physiopraxen");
    expect(report).toContain("Der digitale KI Mitarbeiter ohne Gehalt, Urlaub oder Krankheit");
    expect(report).toContain("Konkrete Tool Empfehlungen + kostenlose Praxisanalyse");
    expect(text(render(Anleitung))).toContain("KI-Agenten");
    for (const [page, Page, id] of [
      ["DankeKiReport", DankeKiReport, "6f29tx1vos"],
      ["DankeExitPlan", DankeExitPlan, "gbgtl8rg7j"],
    ] as [string, ComponentType, string][]) {
      expect(render(Page)).toContain(`media-id="${id}"`);
      expect(source(page)).toContain(`https://fast.wistia.com/embed/${id}.js`);
      expect(source(page)).toContain('navigate("/termin")');
    }
    expect(render(KiReportTermin)).toContain("https://wa.me/491791653801?text=KI-Report%202026");
    for (const [page, Page, tag] of [
      ["WebseiteTermin", WebseiteTermin, "180001"],
      ["KiReportTermin", KiReportTermin, "120001"],
      ["ExitPlanTermin", ExitPlanTermin, "150001"],
    ] as [string, ComponentType, string][]) {
      expect(render(Page)).toContain(`data-url="${CALENDLY_URL}"`);
      expect(source(page)).toContain(`/api/testoptimierer/tag/${tag}`);
      expect(source(page)).toContain('navigate("/danke-termin")');
    }
    expect(source("Anleitung")).toContain("https://fast.wistia.net/embed/iframe/dp3vfy7i47?web_component=true&seo=true&autoPlay=true");
    expect(source("Anleitung")).toContain('navigate("/webseite-termin")');
  });

  it("contains no old offer variants or typos in client/server text literals and JSX", () => {
    const violations: string[] = [];
    function inspect(directory: string) {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) { inspect(file); continue; }
        if (!/\.(?:tsx?|html|json)$/.test(file) || /\.(?:test|spec)\.ts$/.test(file)) continue;
        const content = readFileSync(file, "utf8");
        const check = (value: string) => {
          if (OLD_OFFER.test(value)) violations.push(`${path.relative(root, file)}: ${value.trim()}`);
        };
        if (!/\.tsx?$/.test(file)) { check(content); continue; }
        const tree = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
        function visit(node: ts.Node) {
          if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)
            || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) check(node.text);
          ts.forEachChild(node, visit);
        }
        visit(tree);
      }
    }
    inspect(path.join(root, "client"));
    inspect(path.join(root, "server"));
    inspect(path.join(root, "shared"));
    expect(violations).toEqual([]);
  });
});
