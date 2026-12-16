import { createElement } from "react";
import { __iconNode as award } from "lucide-react/dist/esm/icons/award.mjs";
import { __iconNode as calendarCheck } from "lucide-react/dist/esm/icons/calendar-check.mjs";
import { __iconNode as clock } from "lucide-react/dist/esm/icons/clock.mjs";
import { __iconNode as handHeart } from "lucide-react/dist/esm/icons/hand-heart.mjs";
import { __iconNode as handshake } from "lucide-react/dist/esm/icons/handshake.mjs";
import { __iconNode as messagesSquare } from "lucide-react/dist/esm/icons/messages-square.mjs";
import { __iconNode as notebookPen } from "lucide-react/dist/esm/icons/notebook-pen.mjs";
import { __iconNode as presentation } from "lucide-react/dist/esm/icons/presentation.mjs";
import { __iconNode as sprout } from "lucide-react/dist/esm/icons/sprout.mjs";
import { __iconNode as ticket } from "lucide-react/dist/esm/icons/ticket.mjs";

import type { Badge } from "@/lib/engagement/badges";

export const POST_SIZE = 1080;

const ICONS: Record<string, typeof award> = {
  welcome: sprout,
  meetings: calendarCheck,
  hours: clock,
  events: ticket,
  organiser: presentation,
  recognised: handHeart,
  buddy: handshake,
  interviewer: messagesSquare,
  handover: notebookPen,
  terms: award,
};

// The number a badge is about, if it has one: 10 meetings, 100 hours, 12 interviews.
export function badgeFigure(badge: Badge): string | null {
  return (badge.label.match(/\d+/) ?? badge.detail.match(/\d+/))?.[0] ?? null;
}

export const badgeCaption = (badge: Badge) => `I earned the ${badge.label} badge with AIESEC in Lebanon.`;

export const postFileName = (badge: Badge) => `aiesec-in-lebanon-${badge.key}-badge.png`;

const C = { x: 540, y: 418 };
const ROSETTE = 262;
const RIM = 212;
const DISC = 192;
const point = (r: number, a: number) => `${(C.x + r * Math.cos(a)).toFixed(1)},${(C.y + r * Math.sin(a)).toFixed(1)}`;

function scallop(r: number, bumps: number, depth: number, turn = 0) {
  const points = Array.from({ length: 720 }, (_, i) => {
    const a = (i / 720) * Math.PI * 2;
    return point(r - depth * (1 - Math.abs(Math.cos(((a + turn) * bumps) / 2))), a);
  });
  return `M${points.join("L")}Z`;
}

const PETALS = 24;
const ROSETTE_BACK = scallop(ROSETTE + 8, PETALS, 22, Math.PI / PETALS);
const ROSETTE_FRONT = scallop(ROSETTE, PETALS, 20);
const BEADS = Array.from({ length: 64 }, (_, i) => point(RIM + 24, (i / 64) * Math.PI * 2).split(","));
const BOKEH = [
  [900, 170, 26, 0.12],
  [1000, 360, 14, 0.14],
  [150, 700, 20, 0.07],
] as const;

// Fine wave rings, as printed on certificates, behind the medal.
const GUILLOCHE = Array.from({ length: 14 }, (_, ring) => {
  const base = 300 + ring * 15;
  const points = Array.from({ length: 721 }, (_, i) => {
    const a = (i / 720) * Math.PI * 2;
    return point(base + 11 * Math.sin(a * 18 + ring * 0.9), a);
  });
  return `M${points.join("L")}`;
}).join("");

// A satin ribbon tail with gold pinstripes, tucked behind the medal and splayed to one side.
function tail(side: 1 | -1) {
  const x = (dx: number) => C.x + side * dx;
  const top = C.y + 170;
  const end = C.y + 392;
  const splay = 156;
  const along = (dx: number, t: number) => `${x(dx + splay * t)},${top + (end - top) * t}`;
  const notch = 1 - 58 / (end - top);
  const body = `M${along(-10, 0)}L${along(132, 0)}L${along(132, 1)}L${along(61, notch)}L${along(-10, 1)}Z`;
  const fold = `M${along(-10, 0)}L${along(132, 0)}L${along(132, 0.32)}Z`;
  const inner = `M${along(132, 1)}L${along(61, notch)}L${along(132, notch - 0.06)}Z`;
  const band = `M${along(40, 0)}L${along(66, 0)}L${along(70, 0.78)}L${along(44, 0.78)}Z`;
  return (
    <g key={side}>
      <path d={body} fill="url(#satin)" />
      <path d={band} fill="#ffffff" fillOpacity="0.16" />
      <path d={inner} fill="#000a26" fillOpacity="0.3" />
      <path d={`M${along(6, 0)}L${along(6, 0.97)}`} stroke="url(#metal)" strokeWidth="3.5" />
      <path d={`M${along(116, 0)}L${along(116, 0.94)}`} stroke="url(#metal)" strokeWidth="3.5" />
      <path d={`M${along(130, 0)}L${along(130, 1)}`} stroke="#9cc8ff" strokeOpacity="0.7" strokeWidth="2" />
      <path d={fold} fill="#000a26" fillOpacity="0.35" />
      <path d={body} fill="url(#fold)" />
    </g>
  );
}

function glint(x: number, y: number, r: number) {
  return (
    <g key={`${x},${y}`}>
      <circle cx={x} cy={y} r={r * 0.7} fill="#ffffff" fillOpacity="0.55" filter="url(#blur8)" />
      <ellipse cx={x} cy={y} rx={r} ry={2.2} fill="#ffffff" />
      <ellipse cx={x} cy={y} rx={2.2} ry={r * 0.8} fill="#ffffff" />
    </g>
  );
}

// The background, light, ribbons and medal, drawn as one picture; text sits on top.
function Artwork({ icon }: { icon: typeof award | null }) {
  return (
    <svg width={POST_SIZE} height={POST_SIZE} viewBox={`0 0 ${POST_SIZE} ${POST_SIZE}`} style={{ position: "absolute", top: 0, left: 0 }}>
      <defs>
        <linearGradient id="bg" x1="0.2" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#1683ff" />
          <stop offset="0.55" stopColor="#0450c4" />
          <stop offset="1" stopColor="#021f58" />
        </linearGradient>
        <radialGradient id="vignette" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0.5" stopColor="#011640" stopOpacity="0" />
          <stop offset="1" stopColor="#011640" stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id="halo" cx={C.x} cy={C.y} r={ROSETTE * 1.5} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8fd0ff" stopOpacity="0.6" />
          <stop offset="0.6" stopColor="#4aa8ff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#4aa8ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="shaft" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="blur40" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="40" />
        </filter>
        <filter id="blur8" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="blur3" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="26" stdDeviation="24" floodColor="#00113a" floodOpacity="0.55" />
        </filter>
        <filter id="iconShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0.6" stdDeviation="0.5" floodColor="#00113a" floodOpacity="0.45" />
        </filter>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2b0" />
          <stop offset="0.18" stopColor="#e8a91c" />
          <stop offset="0.38" stopColor="#8a5a08" />
          <stop offset="0.55" stopColor="#ffd96a" />
          <stop offset="0.75" stopColor="#b8780f" />
          <stop offset="1" stopColor="#ffe9a0" />
        </linearGradient>
        <linearGradient id="iconGold" x1="0" y1="0" x2="0" y2="1" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff2b0" />
          <stop offset="0.5" stopColor="#ffd25a" />
          <stop offset="1" stopColor="#e8a91c" />
        </linearGradient>
        <linearGradient id="metalBack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c98a12" />
          <stop offset="1" stopColor="#6e4404" />
        </linearGradient>
        <linearGradient id="silver" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#c9d6e8" />
          <stop offset="0.6" stopColor="#8fa3bf" />
          <stop offset="0.8" stopColor="#eef3fa" />
          <stop offset="1" stopColor="#a9bad1" />
        </linearGradient>
        <radialGradient id="glass" cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#62b6ff" />
          <stop offset="0.5" stopColor="#1d6fe0" />
          <stop offset="1" stopColor="#0a3a9e" />
        </radialGradient>
        <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="satin" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a2f8f" />
          <stop offset="0.5" stopColor="#2f7bff" />
          <stop offset="1" stopColor="#0b3fb5" />
        </linearGradient>
        <radialGradient id="patternFade" cx={C.x} cy={C.y} r="520" gradientUnits="userSpaceOnUse">
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <mask id="patternMask">
          <rect width={POST_SIZE} height={POST_SIZE} fill="url(#patternFade)" />
        </mask>
        <linearGradient id="fold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000a26" stopOpacity="0.55" />
          <stop offset="0.3" stopColor="#000a26" stopOpacity="0" />
        </linearGradient>
        <clipPath id="discClip">
          <circle cx={C.x} cy={C.y} r={DISC} />
        </clipPath>
      </defs>
      <rect width={POST_SIZE} height={POST_SIZE} fill="url(#bg)" />
      <path d="M1180,-80L1010,-80L420,1100L700,1100Z" fill="url(#shaft)" filter="url(#blur40)" />
      <path d="M1180,-80L1120,-80L840,1100L960,1100Z" fill="url(#shaft)" fillOpacity="0.7" filter="url(#blur40)" />
      <path d="M1180,-80L1150,-80L150,900L260,1000Z" fill="url(#shaft)" fillOpacity="0.45" filter="url(#blur40)" />
      {BOKEH.map(([x, y, r, o]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill="#cfe8ff" fillOpacity={o} filter="url(#blur3)" />
      ))}
      <path d={GUILLOCHE} fill="none" stroke="#ffffff" strokeOpacity="0.11" strokeWidth="1.3" mask="url(#patternMask)" />
      <rect width={POST_SIZE} height={POST_SIZE} fill="url(#vignette)" />
      <circle cx={C.x} cy={C.y} r={ROSETTE * 1.5} fill="url(#halo)" />
      <ellipse cx={C.x} cy={C.y + 400} rx="240" ry="26" fill="#000a26" fillOpacity="0.4" filter="url(#blur8)" />
      <g filter="url(#shadow)">
        {tail(-1)}
        {tail(1)}
        <path d={ROSETTE_BACK} fill="url(#metalBack)" />
        <path d={ROSETTE_FRONT} fill="url(#metal)" />
      </g>
      <circle cx={C.x} cy={C.y} r={RIM + 34} fill="none" stroke="#fff6cc" strokeOpacity="0.7" strokeWidth="1.5" />
      <circle cx={C.x} cy={C.y} r={RIM + 13} fill="none" stroke="#6e4404" strokeOpacity="0.55" strokeWidth="3" />
      {BEADS.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="2.6" fill="#7a4e06" fillOpacity="0.55" />
      ))}
      <circle cx={C.x} cy={C.y} r={RIM} fill="url(#silver)" />
      <circle cx={C.x} cy={C.y} r={DISC} fill="url(#glass)" />
      <circle cx={C.x} cy={C.y} r={DISC - 3} fill="none" stroke="#04235f" strokeOpacity="0.6" strokeWidth="6" />
      <circle cx={C.x} cy={C.y} r={DISC - 12} fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.5" />
      <g clipPath="url(#discClip)">
        <ellipse cx={C.x - 30} cy={C.y - DISC * 0.62} rx={DISC * 0.95} ry={DISC * 0.55} fill="url(#gloss)" />
      </g>
      <path d={`M${point(RIM - 4, -2.6)}A${RIM - 4},${RIM - 4} 0 0 1 ${point(RIM - 4, -1.9)}`} fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      {icon && (
        <g transform={`translate(${C.x - 84},${C.y - 84}) scale(7)`} fill="none" stroke="url(#iconGold)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" filter="url(#iconShadow)">
          {icon.map(([tag, attrs]) => createElement(tag, { ...attrs, key: attrs.key }))}
        </g>
      )}
      <path d={`M${point(ROSETTE - 22, -2.75)}A${ROSETTE - 22},${ROSETTE - 22} 0 0 1 ${point(ROSETTE - 22, -2.2)}`} fill="none" stroke="#fffbe6" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
      {glint(C.x + 172, C.y - 176, 46)}
      {glint(C.x + 300, C.y - 250, 16)}
    </svg>
  );
}

// The number twice: a darker copy below for depth, then a face lit from above.
function Figure({ figure }: { figure: string }) {
  const size = figure.length > 2 ? 168 : figure.length > 1 ? 224 : 244;
  const box = (dy: number) =>
    ({
      position: "absolute",
      top: C.y - size * 0.52 + dy,
      left: 0,
      width: POST_SIZE,
      display: "flex",
      justifyContent: "center",
      fontSize: size,
      fontWeight: 900,
      lineHeight: 1,
      letterSpacing: -4,
    }) as const;
  return (
    <>
      <div style={{ ...box(8), color: "#0b3f9c", textShadow: "0 10px 18px rgba(0, 16, 54, 0.45)" }}>{figure}</div>
      <div style={{ ...box(0), backgroundImage: "linear-gradient(180deg, #ffffff 40%, #c4dcff 100%)", backgroundClip: "text", color: "transparent" }}>{figure}</div>
    </>
  );
}

// Drawn by next/og: flexbox only, so every box with children is a flex box.
export function BadgePost({ badge, name }: { badge: Badge; name: string | null }) {
  const figure = badgeFigure(badge);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Lato", color: "#ffffff" }}>
      <Artwork icon={figure ? null : (ICONS[badge.key] ?? award)} />
      {figure && <Figure figure={figure} />}
      <div style={{ position: "absolute", top: 54, left: 0, width: POST_SIZE, display: "flex", justifyContent: "center", fontSize: 32, fontWeight: 700, letterSpacing: 3.5, color: "#fff1c4" }}>
        AIESEC in Lebanon
      </div>
      <div style={{ position: "absolute", top: 836, left: 0, width: POST_SIZE, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 1.05, letterSpacing: -1.5, textShadow: "0 4px 18px rgba(0, 16, 54, 0.45)" }}>{badge.label}</div>
        <div style={{ marginTop: 16, fontSize: 36, color: "#e6f0ff" }}>{name ? `Earned by ${name}` : "Badge earned"}</div>
      </div>
    </div>
  );
}
