import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  GrowthQuizExpertProof,
  GROWTH_QUIZ_EXPERT_FRAME,
} from "../../client/src/components/GrowthQuizExpertProof";

describe("explicitly requested isolated expert proof in the quiz", () => {
  it("renders the original public provider frame without executing a loader in the quiz", () => {
    const html = renderToStaticMarkup(createElement(GrowthQuizExpertProof));
    expect(html).toContain(GROWTH_QUIZ_EXPERT_FRAME);
    expect(html).toContain("<iframe");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("embed.js");
    expect(html).toContain('referrerPolicy="origin"');
    expect(html).toContain(
      'sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"'
    );
    expect(html).not.toMatch(/accessToken|contact|answers|email|phone|session/);
  });
  it("has no dynamic private URL parameters and cannot navigate the parent", () => {
    const url = new URL(GROWTH_QUIZ_EXPERT_FRAME);
    expect(url.origin).toBe("https://widget.trustmarkt.de");
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
    expect(
      renderToStaticMarkup(createElement(GrowthQuizExpertProof))
    ).not.toContain("allow-top-navigation");
  });
});
