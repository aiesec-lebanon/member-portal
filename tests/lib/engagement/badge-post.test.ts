import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";

import { badgeCaption, badgeFigure, BadgePost, POST_SIZE, postFileName } from "@/lib/engagement/badge-post";
import { badgesFor } from "@/lib/engagement/badges";
import { postFonts } from "@/lib/engagement/post-fonts";

const all = badgesFor({
  welcomed: true,
  meetings: 23,
  hours: 120,
  events: 7,
  led: 2,
  recognised: 4,
  shoutOuts: 12,
  buddies: 1,
  interviews: 12,
  pulses: 1,
  goals: 6,
  learning: 1,
  reflections: 4,
  checkIns: 41,
  tasks: 55,
  fixes: 1,
  handover: true,
  terms: 3,
});
const byKey = (key: string) => all.find((b) => b.key === key)!;

describe("badge post", () => {
  it("puts the badge's number on the hexagon, or only its icon when it has none", () => {
    expect(all.map((b) => [b.key, badgeFigure(b)])).toEqual([
      ["welcome", null],
      ["meetings", "10"],
      ["hours", "100"],
      ["events", "5"],
      ["organiser", null],
      ["shoutouts", "10"],
      ["recognised", "3"],
      ["buddy", null],
      ["pulses", null],
      ["goals", "5"],
      ["learning", null],
      ["reflection", "4"],
      ["interviewer", "5"],
      ["checkins", "40"],
      ["tasks", "50"],
      ["fixes", null],
      ["handover", null],
      ["terms", "3"],
    ]);
  });

  it("suggests a caption and a file name", () => {
    expect(badgeCaption(byKey("hours"))).toBe("I earned the 100 hours badge with AIESEC in Lebanon.");
    expect(postFileName(byKey("buddy"))).toBe("aiesec-in-lebanon-buddy-badge.png");
  });

  it("draws a square PNG in Lato", { timeout: 60_000 }, async () => {
    const fonts = await postFonts();
    const out = process.env.BADGE_POST_OUT;
    const posts = out ? all.map((b, i) => [b.key, i % 2 ? null : "Rami Khoury"] as const) : ([["hours", "Rami Khoury"], ["welcome", null]] as const);
    for (const [key, name] of posts) {
      const png = Buffer.from(await new ImageResponse(BadgePost({ badge: byKey(key), name }), { width: POST_SIZE, height: POST_SIZE, fonts }).arrayBuffer());
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(POST_SIZE);
      if (out) await writeFile(join(out, `${key}.png`), png);
    }
  });
});
