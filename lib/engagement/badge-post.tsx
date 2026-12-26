import { BadgeHex, badgeTone, HEX_VIEW } from "@/lib/engagement/badge-art";
import type { Badge } from "@/lib/engagement/badges";

export const POST_SIZE = 1080;

// The step a badge marks, if it has one: 10 meetings, 100 hours, 20 interviews.
export const badgeFigure = (badge: Badge): string | null => badge.label.match(/\d+/)?.[0] ?? null;

export const badgeCaption = (badge: Badge) => `I earned the ${badge.label} badge with AIESEC in Lebanon.`;

export const postFileName = (badge: Badge) => `aiesec-in-lebanon-${badge.key}-badge.png`;

// The word on the badge's pill, under its number or icon.
const KIND: Record<string, string> = {
  welcome: "Welcome",
  meetings: "Meetings",
  hours: "Hours",
  events: "Events",
  organiser: "Organiser",
  shoutouts: "Shout-outs",
  recognised: "Recognised",
  buddy: "Buddy",
  pulses: "Pulse",
  goals: "Goals",
  learning: "Learning",
  reflection: "Reflection",
  interviewer: "Interviews",
  checkins: "Check-ins",
  tasks: "Tasks",
  fixes: "Fixes",
  handover: "Handover",
  terms: "Terms",
};

const HEX = 516;
const SCALE = HEX / HEX_VIEW.size;
const CENTRE = { x: 540, y: 400 };
const px = (units: number) => units * SCALE;

const sparkle = (x: number, y: number, r: number) => `M${x},${y - r}Q${x},${y} ${x + r},${y}Q${x},${y} ${x},${y + r}Q${x},${y} ${x - r},${y}Q${x},${y} ${x},${y - r}Z`;
const SPARKLES = [
  [250, 300, 30, "#ffffff", 0.95],
  [840, 250, 22, "#ffffff", 0.9],
  [880, 500, 38, "#ffffff", 0.95],
  [190, 520, 16, "#ffffff", 0.8],
  [760, 640, 14, "#0a6fe8", 0.7],
] as const;

function Backdrop() {
  return (
    <svg width={POST_SIZE} height={POST_SIZE} viewBox={`0 0 ${POST_SIZE} ${POST_SIZE}`} style={{ position: "absolute", top: 0, left: 0 }}>
      <defs>
        <linearGradient id="sky" x1="1" y1="0" x2="0.1" y2="0.9">
          <stop offset="0" stopColor="#0a8cff" />
          <stop offset="0.32" stopColor="#6fbcff" />
          <stop offset="0.7" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <rect width={POST_SIZE} height={POST_SIZE} fill="url(#sky)" />
      {SPARKLES.map(([x, y, r, colour, opacity]) => (
        <path key={`${x},${y}`} d={sparkle(x, y, r)} fill={colour} fillOpacity={opacity} />
      ))}
    </svg>
  );
}

const band = (top: number) => ({ position: "absolute", top, left: 0, width: POST_SIZE, display: "flex", justifyContent: "center" }) as const;

// Drawn by next/og: flexbox only, so every box with children is a flex box. Text sits over the SVG.
export function BadgePost({ badge, name }: { badge: Badge; name: string | null }) {
  const figure = badgeFigure(badge);
  const [, ink] = badgeTone(badge);
  const size = figure && figure.length > 2 ? 160 : 190;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Lato", color: "#0c1625", background: "#ffffff" }}>
      <Backdrop />
      <BadgeHex badge={badge} size={HEX} icon={!figure} style={{ position: "absolute", left: CENTRE.x + px(HEX_VIEW.x), top: CENTRE.y + px(HEX_VIEW.y) }} />
      {figure && (
        <div style={{ ...band(CENTRE.y + px(4) - size * 0.53), fontSize: size, fontWeight: 900, lineHeight: 1, letterSpacing: -4, color: "#ffffff", textShadow: `0 6px 0 ${ink}` }}>
          {figure}
        </div>
      )}
      <div style={band(CENTRE.y + px(210) - 32)}>
        <div style={{ display: "flex", height: 64, alignItems: "center", padding: "0 36px", borderRadius: 32, background: "#ffffff", color: ink, fontSize: 30, fontWeight: 900, letterSpacing: 3, textTransform: "uppercase" }}>
          {KIND[badge.key] ?? badge.label}
        </div>
      </div>
      <div style={{ ...band(736), flexDirection: "column", alignItems: "center", padding: "0 80px", textAlign: "center" }}>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1 }}>{badge.label}</div>
        {name && <div style={{ marginTop: 13, fontSize: 32, lineHeight: 1.2, color: "#5b6b80" }}>{name}</div>}
        <div style={{ display: "flex", alignItems: "center", marginTop: name ? 34 : 40, fontSize: 28, letterSpacing: 1, color: "#6b7889" }}>
          <svg width="40" height="30" viewBox="0 0 40 30" style={{ marginRight: 14 }}>
            <path d="M5,15 L15,25 L35,5" fill="none" stroke="#6b7889" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Badge unlocked
        </div>
      </div>
      <div style={{ ...band(988), fontSize: 34, fontWeight: 900, lineHeight: 1.2 }}>AIESEC in Lebanon</div>
    </div>
  );
}
