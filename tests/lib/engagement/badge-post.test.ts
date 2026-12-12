import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";

import { badgeCaption, badgeFigure, BadgePost, POST_SIZE, postFileName } from "@/lib/engagement/badge-post";
import { badgesFor } from "@/lib/engagement/badges";

const all = badgesFor({ welcomed: true, meetings: 23, hours: 120, recognised: 4, buddied: true, interviews: 12, handover: true, terms: 3 });
const byKey = (key: string) => all.find((b) => b.key === key)!;

describe("badge post", () => {
  it("puts the badge's number in the ring, or a tick when it has none", () => {
    expect(all.map((b) => [b.key, badgeFigure(b)])).toEqual([
      ["welcome", null],
      ["meetings", "10"],
      ["hours", "100"],
      ["recognised", "4"],
      ["buddy", null],
      ["interviewer", "12"],
      ["handover", null],
      ["terms", "3"],
    ]);
  });

  it("suggests a caption and a file name", () => {
    expect(badgeCaption(byKey("hours"))).toBe("I earned the 100 hours badge with AIESEC in Lebanon.");
    expect(postFileName(byKey("buddy"))).toBe("aiesec-in-lebanon-buddy-badge.png");
  });

  it("draws a square PNG in Lato", { timeout: 30_000 }, async () => {
    const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
    const fonts = await Promise.all(
      ([["Lato-Light.ttf", 300], ["Lato-Regular.ttf", 400], ["Lato-Bold.ttf", 700]] as const).map(async ([file, weight]) => ({ name: "Lato", data: await font(file), weight, style: "normal" as const })),
    );
    for (const [key, name] of [["hours", "Rami Khoury"], ["welcome", null]] as const) {
      const png = Buffer.from(await new ImageResponse(BadgePost({ badge: byKey(key), name }), { width: POST_SIZE, height: POST_SIZE, fonts }).arrayBuffer());
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(POST_SIZE);
      if (process.env.BADGE_POST_OUT) await writeFile(join(process.env.BADGE_POST_OUT, `${key}.png`), png);
    }
  });
});
