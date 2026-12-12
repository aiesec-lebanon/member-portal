import type { Badge } from "@/lib/engagement/badges";

export const POST_SIZE = 1080;

const INK = "#0c1625";
const MUTED = "#4d5b6e";
const BLUE = "#0a64d6";

// The number a badge is about, if it has one: 10 meetings, 100 hours, 12 interviews.
export function badgeFigure(badge: Badge): string | null {
  return (badge.label.match(/\d+/) ?? badge.detail.match(/\d+/))?.[0] ?? null;
}

export const badgeCaption = (badge: Badge) => `I earned the ${badge.label} badge with AIESEC in Lebanon.`;

export const postFileName = (badge: Badge) => `aiesec-in-lebanon-${badge.key}-badge.png`;

// Drawn by next/og, which knows flexbox and a little CSS, so every box with children is a flex box.
export function BadgePost({ badge, name }: { badge: Badge; name: string | null }) {
  const figure = badgeFigure(badge);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 96,
        background: "#ffffff",
        color: INK,
        fontFamily: "Lato",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 26, color: MUTED }}>Badge earned</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 56 }}>
        <div style={{ width: 280, height: 280, borderRadius: 140, border: `3px solid ${BLUE}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {figure ? (
            <div style={{ fontSize: figure.length > 2 ? 104 : 132, fontWeight: 300, letterSpacing: -2 }}>{figure}</div>
          ) : (
            <svg width="150" height="150" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, maxWidth: 860 }}>
          <div style={{ fontSize: 76, fontWeight: 300, lineHeight: 1.1, letterSpacing: -0.8 }}>{badge.label}</div>
          {name && <div style={{ fontSize: 32, color: MUTED }}>{name}</div>}
        </div>
      </div>
      <div style={{ fontSize: 30, fontWeight: 700, color: BLUE }}>AIESEC in Lebanon</div>
    </div>
  );
}
