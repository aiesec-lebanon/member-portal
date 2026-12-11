import { describe, expect, it } from "vitest";

import { awaySchema, hoursSchema, meetingSchema } from "@/lib/meetings/inputs";

const meeting = (overrides: Record<string, string> = {}) => ({
  title: "General assembly",
  kind: "GENERAL_ASSEMBLY",
  date: "2026-12-17",
  from: "18:00",
  to: "19:30",
  place: "LAU Byblos, room 204",
  link: "",
  audience: "ALL",
  team: "",
  agenda: "",
  ...overrides,
});

describe("meetingSchema", () => {
  it("reads the times as Beirut time", () => {
    const m = meetingSchema.parse(meeting());
    expect(m.startsAt).toEqual(new Date("2026-12-17T16:00:00Z"));
    expect(m.endsAt).toEqual(new Date("2026-12-17T17:30:00Z"));
    expect(m).toMatchObject({ team: null, link: null, agenda: null });
  });

  it("needs a place or a link, an end after the start, and a team for a team meeting", () => {
    const errors = (o: Record<string, string>) => meetingSchema.safeParse(meeting(o)).error?.issues.map((i) => i.path.join("."));
    expect(errors({ place: "" })).toEqual(["place"]);
    expect(meetingSchema.safeParse(meeting({ place: "", link: "https://meet.google.com/abc-defg-hij" })).success).toBe(true);
    expect(errors({ to: "17:00" })).toEqual(["to"]);
    expect(errors({ audience: "TEAM" })).toEqual(["team"]);
    expect(meetingSchema.parse(meeting({ audience: "TEAM", team: "Marketing" })).team).toBe("Marketing");
    expect(meetingSchema.parse(meeting({ team: "Marketing" })).team).toBeNull();
  });

  it("refuses links that aren't https and times that aren't times", () => {
    expect(meetingSchema.safeParse(meeting({ link: "http://meet.example.com" })).success).toBe(false);
    expect(meetingSchema.safeParse(meeting({ from: "25:00" })).success).toBe(false);
  });
});

describe("hoursSchema", () => {
  it("takes whole or half hours from 0.5 to 12", () => {
    expect(hoursSchema.parse({ workedOn: "2026-12-10", hours: "2.5", what: "Sponsor calls", category: "PROJECT" }).hours).toBe(2.5);
    for (const hours of ["0", "0.25", "12.5", "x"]) {
      expect(hoursSchema.safeParse({ workedOn: "2026-12-10", hours, what: "Calls", category: "PROJECT" }).success).toBe(false);
    }
  });
});

describe("awaySchema", () => {
  it("keeps the end on or after the start, and under a year", () => {
    expect(awaySchema.parse({ startsOn: "2026-12-20", endsOn: "2026-12-20", reason: "EXAMS", note: "" }).note).toBeNull();
    expect(awaySchema.safeParse({ startsOn: "2026-12-20", endsOn: "2026-12-19", reason: "EXAMS", note: "" }).success).toBe(false);
    expect(awaySchema.safeParse({ startsOn: "2026-01-01", endsOn: "2027-01-03", reason: "TRAVEL", note: "" }).success).toBe(false);
  });
});
