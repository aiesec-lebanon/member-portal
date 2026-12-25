import type { CSSProperties, ReactNode } from "react";

import type { Badge } from "@/lib/engagement/badges";

// A gradient per kind; hours step up from bronze to silver to gold.
const TONES: Record<string, readonly [string, string]> = {
  welcome: ["#5ee0cf", "#14877d"],
  meetings: ["#4db3ff", "#0a5fcc"],
  events: ["#ff9a8a", "#d4402f"],
  organiser: ["#62d0e8", "#0b7fa0"],
  recognised: ["#ff8db4", "#c92a67"],
  buddy: ["#a0e068", "#3a9420"],
  interviewer: ["#b79cff", "#6a3fd6"],
  handover: ["#ffb26b", "#dc5a1a"],
  terms: ["#7b95ff", "#2a3fb0"],
};
const HOURS: Record<string, readonly [string, string]> = {
  "10": ["#f4b184", "#a85a22"],
  "50": ["#dfe5ec", "#6f7c8c"],
  "100": ["#ffe07a", "#d9801a"],
};

export function badgeTone(badge: Badge): readonly [string, string] {
  if (badge.key === "hours") return HOURS[badge.label.match(/\d+/)?.[0] ?? "10"] ?? HOURS["10"];
  return TONES[badge.key] ?? TONES.meetings;
}

const hexagon = (r: number) => {
  const x = (r * Math.sqrt(3)) / 2;
  return `0,${-r} ${x},${-r / 2} ${x},${r / 2} 0,${r} ${-x},${r / 2} ${-x},${-r / 2}`;
};

const PERSON = (
  <>
    <circle cx="0" cy="-48" r="34" />
    <path d="M-70,70 Q-70,0 0,0 Q70,0 70,70 Z" />
  </>
);

// Bold white icons in a 200-unit box; ink picks out the details.
function glyph(key: string, ink: string): ReactNode {
  const round = { strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  switch (key) {
    case "welcome":
      return (
        <>
          <rect x="-62" y="-92" width="14" height="178" rx="7" fill="#fff" />
          <path d="M-44,-86 L76,-48 L-44,-6 Z" fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
        </>
      );
    case "meetings":
      return (
        <>
          <rect x="-85" y="-85" width="170" height="160" rx="24" fill="#fff" />
          <path d="M-85,-61 Q-85,-85 -61,-85 L61,-85 Q85,-85 85,-61 L85,-38 L-85,-38 Z" fill={ink} fillOpacity="0.9" />
          <rect x="-50" y="-104" width="16" height="34" rx="8" fill="#fff" stroke={ink} strokeWidth="5" />
          <rect x="34" y="-104" width="16" height="34" rx="8" fill="#fff" stroke={ink} strokeWidth="5" />
          <path d="M-36,18 L-8,44 L40,-6" stroke={ink} strokeWidth="16" {...round} />
        </>
      );
    case "hours":
      return (
        <>
          <circle cx="0" cy="-8" r="84" fill="#fff" />
          <path d="M0,-58 L0,-8 L36,14" stroke={ink} strokeWidth="15" {...round} />
        </>
      );
    case "events":
      return (
        <>
          <path d="M-92,-56 H92 V-22 A22,22 0 0 0 92,22 V56 H-92 V22 A22,22 0 0 0 -92,-22 Z" fill="#fff" stroke="#fff" strokeWidth="10" strokeLinejoin="round" />
          <path d="M34,-42 V42" stroke={ink} strokeWidth="11" strokeDasharray="0.1 21" {...round} />
          <rect x="-62" y="-20" width="64" height="13" rx="6.5" fill={ink} fillOpacity="0.85" />
          <rect x="-62" y="7" width="40" height="13" rx="6.5" fill={ink} fillOpacity="0.85" />
        </>
      );
    case "organiser":
      return (
        <>
          <rect x="-92" y="-84" width="184" height="118" rx="16" fill="#fff" />
          <path d="M-56,8 L-20,-26 L10,-4 L54,-48" stroke={ink} strokeWidth="13" {...round} />
          <path d="M0,34 V58 L-38,92 M0,58 L38,92" stroke="#fff" strokeWidth="14" {...round} />
        </>
      );
    case "recognised":
      return (
        <polygon
          points="0,-114 27,-47.2 98.9,-42.1 43.7,4.2 61.1,74.1 0,36 -61.1,74.1 -43.7,4.2 -98.9,-42.1 -27,-47.2"
          fill="#fff"
          stroke="#fff"
          strokeWidth="12"
          strokeLinejoin="round"
        />
      );
    case "buddy":
      return (
        <>
          <g transform="translate(-44,10) scale(0.8)" fill="#fff" fillOpacity="0.7">
            {PERSON}
          </g>
          <g transform="translate(44,10) scale(0.8)" fill="#fff">
            {PERSON}
          </g>
        </>
      );
    case "interviewer":
      return (
        <>
          <rect x="-92" y="-78" width="184" height="124" rx="34" fill="#fff" />
          <polygon points="-36,40 -58,92 18,44" fill="#fff" />
          <g fill={ink}>
            <circle cx="-44" cy="-16" r="12" />
            <circle cx="0" cy="-16" r="12" />
            <circle cx="44" cy="-16" r="12" />
          </g>
        </>
      );
    case "handover":
      return (
        <>
          <rect x="-66" y="-92" width="132" height="176" rx="20" fill="#fff" />
          <g fill={ink} fillOpacity="0.85">
            <rect x="-38" y="-60" width="76" height="12" rx="6" />
            <rect x="-38" y="-30" width="76" height="12" rx="6" />
            <rect x="-38" y="0" width="46" height="12" rx="6" />
          </g>
          <circle cx="30" cy="48" r="20" fill={ink} />
          <path d="M20,48 L28,56 L42,40" stroke="#fff" strokeWidth="7" {...round} />
        </>
      );
    default:
      return (
        <>
          <path d="M0,-92 L92,-46 L0,0 L-92,-46 Z" fill="#fff" stroke="#fff" strokeWidth="10" strokeLinejoin="round" />
          <path d="M-88,-4 L0,40 L88,-4" stroke="#fff" strokeOpacity="0.85" strokeWidth="18" {...round} />
          <path d="M-88,42 L0,86 L88,42" stroke="#fff" strokeOpacity="0.7" strokeWidth="18" {...round} />
        </>
      );
  }
}

// Shared by the badge list and the share post; viewBox units, centred on the hexagon.
export const HEX_VIEW = { x: -262, y: -248, size: 524 } as const;

export function BadgeHex({ badge, size, icon = true, style }: { badge: Badge; size: number; icon?: boolean; style?: CSSProperties }) {
  const [top, ink] = badgeTone(badge);
  const fill = `hx-${badge.key}`;
  return (
    <svg width={size} height={size} viewBox={`${HEX_VIEW.x} ${HEX_VIEW.y} ${HEX_VIEW.size} ${HEX_VIEW.size}`} aria-hidden="true" style={{ display: "block", ...style }}>
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
      </defs>
      <g opacity="0.22">
        <polygon points={hexagon(240)} transform="translate(0,18)" fill="#0a3c8a" stroke="#0a3c8a" strokeWidth="30" strokeLinejoin="round" />
      </g>
      <polygon points={hexagon(228)} fill="#fff" stroke="#fff" strokeWidth="24" strokeLinejoin="round" />
      <polygon points={hexagon(206)} fill={`url(#${fill})`} stroke={`url(#${fill})`} strokeWidth="22" strokeLinejoin="round" />
      <polygon points={hexagon(186)} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="4" strokeLinejoin="round" />
      {icon && <g transform="translate(0,4) scale(1.22)">{glyph(badge.key, ink)}</g>}
    </svg>
  );
}
