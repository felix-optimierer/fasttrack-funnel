import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GrowthSystemAnimation } from "../../client/src/components/GrowthSystemAnimation";

const html = () => renderToStaticMarkup(createElement(GrowthSystemAnimation));
const css = readFileSync(
  new URL(
    "../../client/src/components/GrowthSystemAnimation.css",
    import.meta.url
  ),
  "utf8"
);

describe("Persistent transparent hero animation", () => {
  it("renders four information cards and all three plan levers in the first render", () => {
    const result = html();
    expect(result.match(/data-growth-system-input=/g)).toHaveLength(4);
    expect(result.match(/data-growth-system-lever=/g)).toHaveLength(3);
    for (const label of [
      "Praxisangaben",
      "Öffentliche Website",
      "Aktueller Engpass",
      "Herausforderungen",
      "&amp; Ziele",
      "Maßnahmenplan",
      "Hebel 1",
      "Hebel 2",
      "Hebel 3",
    ]) {
      expect(result).toContain(label);
    }
  });

  it("shows the original local logo in the core, not a generated wordmark", () => {
    const result = html();
    expect(result).toContain('href="/images/physiofreiheit-system-logo.webp"');
    expect(result).toContain('data-growth-system-logo="true"');
    expect(result).toContain("SYSTEM-KI");
    expect(result).toContain('href="/images/physiofreiheit-system-core.webp"');
  });

  it("has no whole-canvas background and never animates content opacity or visibility", () => {
    expect(css).toMatch(/background:\s*transparent/);
    expect(css).not.toMatch(
      /(?:^|\n)\s*opacity:\s*0(?:[;\s]|$)|visibility:\s*hidden|display:\s*none/
    );
    expect(css).not.toMatch(/@keyframes[^}]*\bopacity\b/);
    expect(html()).not.toContain('<rect x="0" y="0"');
    expect(html()).not.toContain("<video");
  });

  it("supports keyboard pause and preserves a complete static reduced-motion state", () => {
    expect(html()).toContain('type="button"');
    expect(html()).toContain('aria-label="KI-Animation pausieren"');
    expect(html()).toContain('aria-pressed="false"');
    expect(css).toContain("animation-play-state: paused !important");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("animation: none !important");
  });

  it("keeps the illustration disclosure but has no surrounding video titles or trailer", () => {
    const result = html();
    expect(result).toContain("KI-generiert · illustrative Vorschau");
    expect(result).not.toMatch(
      /Neural Core|Quantum Engine|Synapse Flow|Aus deiner Praxis entsteht dein Plan/
    );
    expect(result).not.toMatch(/<h[1-6]|<iframe|<video/);
  });

  it("namespaces SVG references so two instances do not share IDs", () => {
    const result = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(GrowthSystemAnimation),
        createElement(GrowthSystemAnimation)
      )
    );
    const ids = [...result.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
