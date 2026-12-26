import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { browserFrom, bugSchema, pageFrom } from "@/lib/platform/bugs";
import { prepareImage } from "@/lib/platform/images";

const file = (bytes: Uint8Array | Buffer, name = "shot.png") => new File([new Uint8Array(bytes)], name);

describe("bug reports", () => {
  it("fills in the portal page someone came from, and nothing else", () => {
    expect(pageFrom("https://members.aieseclb.org/app/meetings/new?x=1", "members.aieseclb.org")).toBe("/app/meetings/new");
    expect(pageFrom("https://evil.test/app/meetings", "members.aieseclb.org")).toBeNull();
    expect(pageFrom("https://members.aieseclb.org/apply", "members.aieseclb.org")).toBeNull();
    expect(pageFrom("https://members.aieseclb.org/app", "members.aieseclb.org")).toBe("/app");
    expect(pageFrom("https://members.aieseclb.org/app/bugs", "members.aieseclb.org")).toBeNull();
    expect(pageFrom(null, "members.aieseclb.org")).toBeNull();
  });

  it("keeps a short browser line", () => {
    expect(browserFrom("x".repeat(400))).toHaveLength(300);
    expect(browserFrom("  ")).toBeNull();
  });

  it("needs a description and caps both fields", () => {
    expect(bugSchema.safeParse({ what: "  ", page: "" }).success).toBe(false);
    expect(bugSchema.safeParse({ what: "x".repeat(3001) }).success).toBe(false);
    expect(bugSchema.parse({ what: "Save does nothing", page: "" })).toEqual({ what: "Save does nothing", page: null });
  });
});

describe("screenshots", () => {
  it("re-encodes to WebP within 2,000 px and drops hidden data", async () => {
    const photo = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#1683ff" } })
      .jpeg()
      .withExif({ IFD0: { Copyright: "Someone", Artist: "Someone" } })
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const prepared = await prepareImage(file(photo, "photo.jpg"));
    if (typeof prepared === "string") throw new Error(prepared);
    expect([prepared.width, prepared.height]).toEqual([2000, 1000]);
    const meta = await sharp(Buffer.from(prepared.bytes)).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
  });

  it("refuses files that aren't pictures, and big ones", async () => {
    expect(await prepareImage(file(Buffer.from("<svg onload=alert(1)>"), "x.png"))).toBe("unreadable");
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    expect(await prepareImage(file(svg, "x.svg"))).toBe("unreadable");
    expect(await prepareImage(file(new Uint8Array(2 * 1024 * 1024 + 1)))).toBe("too_big");
  });
});
