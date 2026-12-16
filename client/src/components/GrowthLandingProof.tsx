import { useEffect, useRef } from "react";

const EXPERT_PROFILE =
  "https://expertenmarkt.de/experte/bewegungsoptimierer-gmbh-bechhofen";
const CUSTOMERS = Array.from(
  { length: 7 },
  (_, index) => `/images/wachstumsplan-kunden-${index + 1}.webp`
);
const WIDGET_SCRIPT = "https://widget.trustmarkt.de/embed/v1/embed.js";

export function growthWidgetReferrerSource(source: string, policy: string) {
  if (policy === "origin") return null;
  try {
    const url = new URL(source);
    if (
      url.origin === "https://widget.trustmarkt.de" &&
      url.pathname.startsWith("/embed/v1/render/")
    )
      return url.href;
  } catch {
    // Do not touch malformed or unrelated frames.
  }
  return null;
}

type TrustmarktWindow = Window & { initTrustmarktWidgets?: () => void };

export function GrowthCustomerProof() {
  return (
    <a
      href="https://physiofreiheit.de/erfahrungen"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex flex-wrap items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
      aria-label="Erfahrungen der von PhysioFreiheit betreuten Praxen ansehen"
      data-growth-customer-proof
    >
      <div className="flex -space-x-2" aria-hidden="true">
        {CUSTOMERS.map(src => (
          <img
            key={src}
            src={src}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 rounded-full border-2 border-gold/60 object-cover"
          />
        ))}
      </div>
      <p className="text-xs leading-snug text-slate-300">
        Über <strong className="text-white">270 betreute Praxen</strong>
        <br />
        vertrauen PhysioFreiheit.
      </p>
    </a>
  );
}

/** Original company/widget identifiers and embed endpoint from physiofreiheit.de. */
export function GrowthExpertWidget() {
  const widget = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const root = widget.current;
    if (!root) return;
    const setWidgetReferrer = () => {
      if (cancelled) return;
      const frame = root.querySelector<HTMLIFrameElement>("iframe");
      if (!frame) return;
      const source = growthWidgetReferrerSource(
        frame.src,
        frame.referrerPolicy
      );
      if (!source) return;
      // Provider domain verification needs only our public origin, never paths,
      // campaign parameters or private plan credentials. Keep page policy intact.
      frame.referrerPolicy = "origin";
      frame.src = source;
    };
    const observer = new MutationObserver(setWidgetReferrer);
    observer.observe(root, { childList: true, subtree: true });
    setWidgetReferrer();
    const init = () => {
      if (
        cancelled ||
        !widget.current ||
        widget.current.querySelector("iframe")
      )
        return;
      try {
        (window as TrustmarktWindow).initTrustmarktWidgets?.();
      } catch {
        /* The profile link remains usable if the provider fails. */
      }
    };
    let script = document.getElementById(
      "growth-trustmarkt-embed"
    ) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "growth-trustmarkt-embed";
      script.src = WIDGET_SCRIPT;
      script.async = true;
      script.addEventListener("load", init);
      document.body.appendChild(script);
    } else {
      script.addEventListener("load", init);
      init();
    }
    return () => {
      cancelled = true;
      observer.disconnect();
      script?.removeEventListener("load", init);
    };
  }, []);
  return (
    <div
      className="shrink-0"
      style={{ width: 180, height: 126, overflow: "hidden" }}
      aria-label="Echte Bewertungen auf Expertenmarkt"
      data-growth-expert-widget
    >
      <div
        style={{
          width: 240,
          height: 168,
          transform: "scale(.75)",
          transformOrigin: "top left",
        }}
      >
        <div
          ref={widget}
          className="trustmarkt-widget [&:has(iframe)>a]:hidden"
          data-company-id="aBXAObVRjrMnR1WYGny4"
          data-widget-id="P4pa5dXEvxnO2AgmeW3b"
          style={{ minHeight: 168 }}
        >
          <a
            href={EXPERT_PROFILE}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[168px] items-center justify-center rounded-lg border border-gold/30 bg-navy p-4 text-center text-lg font-bold text-gold"
          >
            Bewertungen auf Expertenmarkt ansehen
          </a>
        </div>
      </div>
    </div>
  );
}
