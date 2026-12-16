import { describe, expect, it } from "vitest";
import { growthWidgetReferrerSource } from "../../client/src/components/GrowthLandingProof";

const original =
  "https://widget.trustmarkt.de/embed/v1/render/aBXAObVRjrMnR1WYGny4/P4pa5dXEvxnO2AgmeW3b";

describe("Public growth landing widget referrer boundary", () => {
  it("permits the original provider render URL without changing its identifiers", () => {
    expect(growthWidgetReferrerSource(original, "")).toBe(original);
    expect(
      growthWidgetReferrerSource(original + "?align=center", "no-referrer")
    ).toBe(original + "?align=center");
  });

  it("does not cause repeated iframe reloads after origin policy is installed", () => {
    expect(growthWidgetReferrerSource(original, "origin")).toBeNull();
  });

  it.each([
    "https://widget.trustmarkt.de.evil.example/embed/v1/render/company/widget",
    "https://other.example/embed/v1/render/company/widget",
    "http://widget.trustmarkt.de/embed/v1/render/company/widget",
    "https://widget.trustmarkt.de/embed/v1/embed.js",
    "javascript:alert(1)",
    "not a URL",
    "",
  ])("never changes unrelated or malformed frame source %s", source => {
    expect(growthWidgetReferrerSource(source, "")).toBeNull();
  });
});
