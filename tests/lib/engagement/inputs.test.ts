import { describe, expect, it } from "vitest";

import { announcementSchema, pulseAnswerSchema, pulseSchema, recognitionSchema } from "@/lib/engagement/inputs";

const today = "2026-12-14";
const announcement = (over: Record<string, string> = {}) =>
  announcementSchema(today).safeParse({ title: "Info session", body: "Bring a friend.", link: "", audience: "ALL", team: "", endsOn: "2026-12-28", ...over });

describe("announcementSchema", () => {
  it("accepts a plain announcement and drops the team unless it's for one team", () => {
    const r = announcement({ team: "Marketing" });
    expect(r.success && r.data.team).toBeNull();
    expect(r.success && r.data.endsOn).toEqual(new Date("2026-12-28"));
  });

  it("needs a team for one team, an end from today to 60 days, and an https link", () => {
    expect(announcement({ audience: "TEAM" }).success).toBe(false);
    expect(announcement({ audience: "TEAM", team: "Marketing" }).success).toBe(true);
    expect(announcement({ endsOn: "2026-12-13" }).success).toBe(false);
    expect(announcement({ endsOn: "2026-12-14" }).success).toBe(true);
    expect(announcement({ endsOn: "2027-02-13" }).success).toBe(false);
    expect(announcement({ link: "http://aiesec.org" }).success).toBe(false);
  });
});

describe("other engagement forms", () => {
  it("check recognition, pulse length and answers", () => {
    expect(recognitionSchema.safeParse({ receiverId: "49", value: "LIVING_DIVERSITY", message: "Thanks for the flyers" }).success).toBe(true);
    expect(recognitionSchema.safeParse({ receiverId: "", value: "LIVING_DIVERSITY", message: "Thanks" }).success).toBe(false);
    expect(recognitionSchema.safeParse({ receiverId: "49", value: "KINDNESS", message: "Thanks" }).success).toBe(false);
    expect(pulseSchema.safeParse({ days: "15" }).success).toBe(false);
    expect(pulseSchema.safeParse({ days: "7" }).success).toBe(true);
    expect(pulseAnswerSchema.safeParse({ score: "0", comment: "" }).success).toBe(false);
    expect(pulseAnswerSchema.safeParse({ score: "4", comment: "" })).toMatchObject({ success: true, data: { score: 4 } });
  });
});
