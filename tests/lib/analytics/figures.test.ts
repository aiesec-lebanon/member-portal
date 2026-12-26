import { describe, expect, it } from "vitest";

import { toCsv } from "@/lib/analytics/csv";
import {
  engagementFigures,
  growthFigures,
  lastTerms,
  meetingFigures,
  onboardingFigures,
  peopleFigures,
  previousTerm,
  recruitmentFigures,
  type Spell,
  termWindow,
} from "@/lib/analytics/figures";
import { formatFigure, met, targetsSchema } from "@/lib/analytics/targets";

const now = new Date("2026-12-12T09:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const [A, B] = [1001, 1002];

describe("terms", () => {
  it("steps back across centuries and lists the last few", () => {
    expect(previousTerm("26.27")).toBe("25.26");
    expect(previousTerm("00.01")).toBe("99.00");
    expect(lastTerms("26.27", 4)).toEqual(["23.24", "24.25", "25.26", "26.27"]);
  });

  it("counts the current term up to today and has no window for one that hasn't started", () => {
    expect(termWindow("26.27", now)).toEqual({
      from: new Date("2026-06-30T21:00:00Z"),
      until: now,
      firstDay: day("2026-07-01"),
      endDay: day("2026-12-13"),
    });
    expect(termWindow("25.26", now)).toMatchObject({ until: new Date("2026-06-30T21:00:00Z"), endDay: day("2026-07-01") });
    expect(termWindow("27.28", now)).toBeNull();
    expect(termWindow("26.28", now)).toBeNull();
  });
});

describe("people", () => {
  const spell = (personId: number, officeId: number, startsOn: string, endsOn: string, leader = false): Spell => ({ personId, officeId, startsOn: day(startsOn), endsOn: day(endsOn), leader });
  const spells = [
    spell(1, A, "2025-07-01", "2026-06-30"),
    spell(1, A, "2026-07-01", "2027-06-30", true),
    spell(2, A, "2025-08-01", "2026-06-30"),
    spell(3, A, "2026-09-01", "2027-06-30"),
    spell(4, A, "2025-07-01", "2026-10-31"),
    spell(6, A, "2025-07-01", "2026-06-30"),
    spell(6, B, "2026-07-01", "2027-06-30"),
  ];

  it("counts members, leaders, who joined, who left and who stayed", () => {
    const w = termWindow("26.27", now)!;
    const before = termWindow("25.26", now)!;
    expect(peopleFigures(spells, [A], w, before)).toEqual({ members: 3, leaders: 1, joined: 1, left: 1, stayed: { count: 3, of: 4, percent: 75 } });
    expect(peopleFigures(spells, [A], before, null)).toMatchObject({ members: 4, left: 1, stayed: { of: 0, percent: null } });
    expect(peopleFigures(spells, null, w, before)).toMatchObject({ members: 4, stayed: { count: 3, of: 4 } });
  });

  it("doesn't count someone whose start date EXPA doesn't know as joining", () => {
    const w = termWindow("26.27", now)!;
    expect(peopleFigures([{ personId: 9, officeId: A, startsOn: null, endsOn: null, leader: false }], [A], w, null)).toMatchObject({ members: 1, joined: 0, left: 0 });
  });
});

describe("recruitment, onboarding and engagement", () => {
  it("counts outcomes and the middle number of days to a decision", () => {
    const at = (iso: string) => new Date(iso);
    const figures = recruitmentFigures([
      { submittedAt: at("2026-09-01T10:00:00Z"), outcome: "JOINED", decidedAt: at("2026-09-11T10:00:00Z") },
      { submittedAt: at("2026-09-02T10:00:00Z"), outcome: "NOT_SELECTED", decidedAt: at("2026-09-06T10:00:00Z") },
      { submittedAt: at("2026-09-03T10:00:00Z"), outcome: null, decidedAt: null },
    ]);
    expect(figures).toEqual({ applications: 3, joined: 1, notSelected: 1, withdrew: 0, open: 1, daysToDecision: 7 });
    expect(recruitmentFigures([]).daysToDecision).toBeNull();
  });

  it("shows how likely leavers are to recommend only from five answers", () => {
    const four = [8, 9, 6, 10].map((recommend) => ({ reason: "STUDIES" as const, recommend }));
    expect(onboardingFigures([[true, true], [true, false], []], 4, four)).toEqual({
      newcomers: 3,
      finished: { count: 1, of: 3, percent: 33 },
      leavers: 4,
      surveys: 4,
      reasons: [{ key: "STUDIES", count: 4 }],
      recommend: null,
    });
    expect(onboardingFigures([], 5, [...four, { reason: "WORK", recommend: 7 }]).recommend).toBe(8);
    expect(engagementFigures(["LIVING_DIVERSITY", "ENJOYING_PARTICIPATION", "LIVING_DIVERSITY"], 2, [4, 5, 3, 4])).toEqual({
      recognition: 3,
      byValue: [
        { key: "LIVING_DIVERSITY", count: 2 },
        { key: "ENJOYING_PARTICIPATION", count: 1 },
      ],
      checkIns: 2,
      pulseAnswers: 4,
      pulse: null,
    });
  });
});

describe("meetings and growth", () => {
  it("adds meeting hours to logged hours and leaves excused and unmarked out of attendance", () => {
    const meeting = (kind: "GENERAL_ASSEMBLY" | "TRAINING", hours: number, marks: ("PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | null)[]) => ({
      kind,
      startsAt: new Date("2026-10-01T15:00:00Z"),
      endsAt: new Date(new Date("2026-10-01T15:00:00Z").getTime() + hours * 3_600_000),
      marks,
    });
    expect(meetingFigures([meeting("GENERAL_ASSEMBLY", 2, ["PRESENT", "LATE", "ABSENT", "EXCUSED", null]), meeting("TRAINING", 1.5, ["PRESENT", "PRESENT"])], 3, 4)).toEqual({
      held: 2,
      attendance: { count: 4, of: 5, percent: 80 },
      hours: 10,
      fromMeetings: 7,
      logged: 3,
      perMember: 2.5,
      trainings: 1,
      trainingsAttended: 2,
    });
    expect(meetingFigures([], 0, 0)).toMatchObject({ attendance: { percent: null }, perMember: null });
  });

  it("counts goals without dropped ones and members with a discussed review", () => {
    const ids = new Set([1, 2, 3, 4]);
    const figures = growthFigures(
      {
        goals: [
          { personId: 1, status: "DONE" },
          { personId: 1, status: "DROPPED" },
          { personId: 2, status: "ON_TRACK" },
          { personId: 9, status: "DONE" },
        ],
        reviews: [
          { personId: 1, discussed: true },
          { personId: 1, discussed: true },
          { personId: 3, discussed: false },
        ],
        learning: ["COURSE", "CONFERENCE", "COURSE"],
        plans: 3,
      },
      ids,
    );
    expect(figures).toEqual({
      withGoals: { count: 2, of: 4, percent: 50 },
      goalsDone: { count: 1, of: 2, percent: 50 },
      reviewed: { count: 1, of: 4, percent: 25 },
      discussed: 2,
      learning: 3,
      learningByKind: [
        { key: "COURSE", count: 2 },
        { key: "CONFERENCE", count: 1 },
      ],
      nextTerm: { count: 3, of: 4, percent: 75 },
    });
  });
});

describe("targets and downloads", () => {
  it("takes blank as no target and refuses numbers out of range", () => {
    const blank = { members: "", joined: "", stayed: "", attendance: "", hours_per_member: "", reviews: "" };
    expect(targetsSchema.parse({ ...blank, members: "40", hours_per_member: "12.5" })).toMatchObject({ members: 40, joined: null, hours_per_member: 12.5 });
    expect(targetsSchema.safeParse({ ...blank, stayed: "101" }).success).toBe(false);
    expect(targetsSchema.safeParse({ ...blank, hours_per_member: "2.55" }).success).toBe(false);
    expect(targetsSchema.safeParse({ ...blank, members: "4.5" }).success).toBe(false);
    expect(targetsSchema.safeParse({ ...blank, joined: "-1" }).success).toBe(false);
  });

  it("says whether a target is met and writes figures with their unit", () => {
    expect([met(80, 75), met(70, 75), met(null, 75), met(80, undefined)]).toEqual([true, false, null, null]);
    expect([formatFigure("stayed", 75), formatFigure("hours_per_member", 12.5), formatFigure("members", 40)]).toEqual(["75%", "12.5 h", "40"]);
  });

  it("quotes cells and keeps spreadsheets from running formulas", () => {
    expect(toCsv([["LC", "Members"], ['AIESEC in "AUB"', 40], ["=SUM(A1)", null], ["Total", -1]])).toBe('"LC","Members"\r\n"AIESEC in ""AUB""","40"\r\n"\'=SUM(A1)",""\r\n"Total","-1"\r\n');
  });
});
