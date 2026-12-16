import { useEffect, useId, useState, type CSSProperties } from "react";
import "./GrowthSystemAnimation.css";

const INPUTS = [
  ["Praxisangaben", "Team · Zeit · Wirtschaft"],
  ["Öffentliche Website", "Belegte Informationen"],
  ["Aktueller Engpass", "Deine Einschätzung"],
  ["Herausforderungen", "& Ziele"],
] as const;

const LEVERS = [
  ["Hebel 1", "Deine klare Priorität"],
  ["Hebel 2", "Deine nächste Maßnahme"],
  ["Hebel 3", "Dein konkreter Start"],
] as const;

/** A decorative preview, independent of the real quiz and plan creation. */
export function GrowthSystemAnimation() {
  const id = useId().replace(/:/g, "");
  const [paused, setPaused] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const gold = `${id}-gold`;
  const glow = `${id}-glow`;
  const title = `${id}-title`;
  const description = `${id}-description`;

  return (
    <button
      type="button"
      className={`growth-system-animation${paused ? " is-paused" : ""}`}
      data-growth-system-animation
      aria-label={paused ? "KI-Animation fortsetzen" : "KI-Animation pausieren"}
      aria-pressed={paused}
      title={paused ? "Animation fortsetzen" : "Animation pausieren"}
      onClick={() => setPaused(value => !value)}
    >
      <svg
        viewBox={compact ? "0 0 540 970" : "0 0 960 540"}
        width={compact ? 540 : 960}
        height={compact ? 970 : 540}
        data-growth-system-layout={compact ? "compact" : "wide"}
        role="img"
        aria-labelledby={`${title} ${description}`}
      >
        <title id={title}>
          PhysioFreiheit-System-KI erstellt einen Maßnahmenplan mit drei Hebeln
        </title>
        <desc id={description}>
          Vier dauerhaft sichtbare Eingabeboxen für Praxisangaben, öffentliche
          Websiteinformationen, aktuellen Engpass sowie Herausforderungen und
          Ziele senden Lichtimpulse zum Original-Logo im KI-Kern. Rechts bleiben
          drei Hebel sichtbar und werden nacheinander mit Lichtlinien ergänzt.
          KI-generierte illustrative Vorschau, keine echte laufende Analyse.
        </desc>
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f5db91" />
            <stop offset="1" stopColor="#bc912d" />
          </linearGradient>
          <filter id={glow} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {INPUTS.map(([first, second], index) => {
          const x = compact ? 12 + (index % 2) * 267 : 12;
          const y = compact ? 16 + Math.floor(index / 2) * 89 : 92 + index * 89;
          const wire = compact
            ? `M ${x + 124} ${y + 74} C ${x + 124} 199, 270 195, 270 225`
            : `M 261 ${y + 37} C 292 ${y + 37}, 292 263, 332 263`;
          return (
            <g key={first} data-growth-system-input>
              <path d={wire} className="growth-system-wire" />
              <path
                d={wire}
                pathLength="100"
                className="growth-system-packet"
                style={{ "--flow-delay": `${index * -0.65}s` } as CSSProperties}
                filter={`url(#${glow})`}
              />
              <rect
                x={x}
                y={y}
                width="249"
                height="74"
                rx="13"
                className="growth-system-card"
              />
              <circle
                cx={x + 20}
                cy={y + 25}
                r="3.5"
                fill={index % 2 ? "#85dfed" : "#e7c468"}
              />
              <text x={x + 36} y={y + 31} className="growth-system-input-title">
                {first}
              </text>
              <text
                x={x + 36}
                y={y + 55}
                className={
                  index === 3
                    ? "growth-system-input-title"
                    : "growth-system-input-detail"
                }
              >
                {second}
              </text>
            </g>
          );
        })}

        <g transform={compact ? "translate(-206 120)" : undefined}>
          <g className="growth-system-core-art" aria-hidden="true">
            <image
              href="/images/physiofreiheit-system-core.webp"
              x="312"
              y="99"
              width="328"
              height="328"
              preserveAspectRatio="xMidYMid meet"
            />
          </g>
          <g
            className="growth-system-orbit growth-system-orbit-gold"
            aria-hidden="true"
          >
            <ellipse
              cx="476"
              cy="263"
              rx="157"
              ry="85"
              fill="none"
              stroke="#dfbd66"
              strokeOpacity=".65"
              strokeWidth="1.5"
            />
            <circle
              cx="633"
              cy="263"
              r="4"
              fill="#f4d787"
              filter={`url(#${glow})`}
            />
          </g>
          <g
            className="growth-system-orbit growth-system-orbit-cyan"
            aria-hidden="true"
          >
            <ellipse
              cx="476"
              cy="263"
              rx="150"
              ry="108"
              fill="none"
              stroke="#81ddea"
              strokeOpacity=".5"
              strokeWidth="1"
            />
            <circle
              cx="326"
              cy="263"
              r="3.5"
              fill="#91e7ef"
              filter={`url(#${glow})`}
            />
          </g>
          <circle
            cx="476"
            cy="263"
            r="101"
            fill="#091727"
            fillOpacity=".94"
            stroke={`url(#${gold})`}
            strokeOpacity=".65"
          />
          <image
            href="/images/physiofreiheit-system-logo.webp"
            x="370"
            y="218"
            width="212"
            height="66.25"
            preserveAspectRatio="xMidYMid meet"
            data-growth-system-logo
          />
          <text
            x="476"
            y="311"
            textAnchor="middle"
            className="growth-system-label"
          >
            SYSTEM-KI
          </text>
        </g>

        <path
          d={
            compact
              ? "M 270 540 C 270 561, 270 569, 270 602"
              : "M 633 263 C 668 263, 663 263, 696 263"
          }
          className="growth-system-wire"
        />
        <path
          d={
            compact
              ? "M 270 540 C 270 561, 270 569, 270 602"
              : "M 633 263 C 668 263, 663 263, 696 263"
          }
          pathLength="100"
          className="growth-system-packet growth-system-output-packet"
          filter={`url(#${glow})`}
        />
        <g transform={compact ? "translate(-664 460)" : undefined}>
          <text x="700" y="119" className="growth-system-plan-heading">
            Maßnahmenplan
          </text>
          {LEVERS.map(([label, detail], index) => {
            const y = 148 + index * 94;
            return (
              <g key={label} data-growth-system-lever>
                <rect
                  x="698"
                  y={y}
                  width={compact ? 472 : 250}
                  height="84"
                  rx="13"
                  className="growth-system-card growth-system-plan-card"
                />
                <text x="718" y={y + 27} className="growth-system-lever-label">
                  {label}
                </text>
                <text x="718" y={y + 53} className="growth-system-lever-detail">
                  {detail}
                </text>
                <path
                  d={`M 719 ${y + 67} H 926`}
                  className="growth-system-plan-track"
                />
                <path
                  d={`M 719 ${y + 67} H 926`}
                  className="growth-system-plan-write"
                  style={
                    { "--write-delay": `${index * 1.8}s` } as CSSProperties
                  }
                />
              </g>
            );
          })}
        </g>
        <text
          x={compact ? 270 : 476}
          y={compact ? 934 : 491}
          textAnchor="middle"
          className="growth-system-disclosure"
        >
          KI-generiert · illustrative Vorschau
        </text>
      </svg>
    </button>
  );
}
