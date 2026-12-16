import { describe, expect, it } from "vitest";

import { badgesFor, type BadgeFacts, termsServed } from "@/lib/engagement/badges";
import { driftReasons } from "@/lib/engagement/drift";
import { newLetterCode, readCode, showCode } from "@/lib/engagement/letters";
import { summarise } from "@/lib/engagement/pulse";

const none: BadgeFacts = { welcomed: false, meetings: 0, hours: 0, events: 0, led: 0, recognised: 0, buddied: false, interviews: 0, handover: false, terms: 1 };
const keys = (f: Partial<BadgeFacts>) => badgesFor({ ...none, ...f }).map((b) => b.label);

describe("badgesFor", () => {
  it("gives nothing to someone who hasn't started", () => {
    expect(badgesFor(none)).toEqual([]);
  });

  it("shows only the highest step of each ladder", () => {
    expect(keys({ meetings: 1 })).toEqual(["First meeting"]);
    expect(keys({ meetings: 12 })).toEqual(["10 meetings"]);
    expect(keys({ hours: 9.5 })).toEqual([]);
    expect(keys({ hours: 10 })).toEqual(["10 hours"]);
    expect(keys({ hours: 64 })).toEqual(["50 hours"]);
    expect(keys({ hours: 100 })).toEqual(["100 hours"]);
  });

  it("gives event badges for taking part and for organising or facilitating", () => {
    expect(keys({ events: 1 })).toEqual(["First event"]);
    expect(keys({ events: 6, led: 2 })).toEqual(["5 events", "Event organiser"]);
    expect(badgesFor({ ...none, events: 1, led: 1 }).at(-1)?.detail).toBe("Organised or facilitated an event");
  });

  it("needs three recognitions, five interviews and two terms", () => {
    expect(keys({ recognised: 2, interviews: 4, terms: 1 })).toEqual([]);
    expect(keys({ recognised: 3, interviews: 5, terms: 2 })).toEqual(["Recognised", "Interviewer", "2 terms"]);
  });

  it("gives the checklist, buddy and handover badges", () => {
    expect(keys({ welcomed: true, buddied: true, handover: true })).toEqual(["Welcome aboard", "Buddy", "Handover written"]);
  });
});

describe("termsServed", () => {
  const now = new Date("2026-12-12T00:00:00Z");
  const role = (from: string, to: string | null) => ({ startsOn: new Date(from), endsOn: to ? new Date(to) : null });

  it("counts every July-to-June term a role covered, up to today", () => {
    expect(termsServed([role("2026-07-01", "2027-06-30")], now)).toBe(1);
    expect(termsServed([role("2025-07-01", "2027-06-30")], now)).toBe(2);
    expect(termsServed([role("2024-02-01", "2024-08-15"), role("2024-09-01", null)], now)).toBe(4);
    expect(termsServed([role("2027-01-01", null)], now)).toBe(0);
  });
});

describe("driftReasons", () => {
  const now = new Date("2026-12-14T10:00:00Z");
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
  const base = { marks: [], lastActiveAt: daysAgo(2), since: daysAgo(200), lastCheckIn: null };

  it("flags two absences in a row, newest first", () => {
    expect(driftReasons({ ...base, marks: ["ABSENT", "ABSENT", "PRESENT"] }, now)).toEqual(["Absent from the last 2 meetings"]);
    expect(driftReasons({ ...base, marks: ["ABSENT", "EXCUSED", "ABSENT"] }, now)).toEqual([]);
    expect(driftReasons({ ...base, marks: ["ABSENT"] }, now)).toEqual([]);
  });

  it("flags 30 days without a sign-in, or none since their roles began a month ago", () => {
    expect(driftReasons({ ...base, lastActiveAt: daysAgo(29) }, now)).toEqual([]);
    expect(driftReasons({ ...base, lastActiveAt: daysAgo(45) }, now)).toEqual(["No sign-in for 45 days"]);
    expect(driftReasons({ ...base, lastActiveAt: null, since: daysAgo(10) }, now)).toEqual([]);
    expect(driftReasons({ ...base, lastActiveAt: null, since: daysAgo(31) }, now)).toEqual(["Hasn't signed in yet"]);
  });

  it("stays quiet for 30 days after a check-in", () => {
    const drifting = { ...base, marks: ["ABSENT", "ABSENT"] as const, lastActiveAt: daysAgo(60) };
    expect(driftReasons({ ...drifting, marks: [...drifting.marks], lastCheckIn: daysAgo(10) }, now)).toEqual([]);
    expect(driftReasons({ ...drifting, marks: [...drifting.marks], lastCheckIn: daysAgo(31) }, now)).toHaveLength(2);
  });
});

describe("letter codes", () => {
  it("are 12 unambiguous characters, shown in groups of four", () => {
    const code = newLetterCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
    expect(showCode("ABCDEFGHJKLM")).toBe("ABCD-EFGH-JKLM");
  });

  it("read back however they were typed, and refuse anything else", () => {
    expect(readCode("abcd-efgh-jklm")).toBe("ABCDEFGHJKLM");
    expect(readCode(" ABCD EFGH JKLM ")).toBe("ABCDEFGHJKLM");
    expect(readCode("ABCD-EFGH-JKL")).toBeNull();
    expect(readCode("ABCD-EFGH-JKL0")).toBeNull();
  });
});

describe("pulse results", () => {
  it("count each score and round the average", () => {
    expect(summarise([5, 4, 4, 3, 1])).toEqual({ count: 5, average: 3.4, spread: [1, 0, 1, 2, 1] });
    expect(summarise([])).toEqual({ count: 0, average: 0, spread: [0, 0, 0, 0, 0] });
  });
});
