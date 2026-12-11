import { describe, expect, it } from "vitest";

import { type DatedPosition, dueOn, journeysToOpen, stillLeaving } from "@/lib/onboarding/journeys";

const today = new Date("2026-12-12T00:00:00Z");
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const pos = (personId: number, startsOn: string | null, endsOn: string | null, officeId = 1001, officeKind: "MC" | "LC" = "LC"): DatedPosition => ({
  personId,
  officeId,
  officeKind,
  startsOn: startsOn ? d(startsOn) : null,
  endsOn: endsOn ? d(endsOn) : null,
});

describe("journeysToOpen", () => {
  it("opens onboarding for a first role that started in the last 60 days", () => {
    expect(journeysToOpen([pos(1, "2026-11-01", "2027-07-31")], today)).toEqual([
      { personId: 1, officeId: 1001, kind: "ONBOARDING", startsOn: d("2026-11-01") },
    ]);
  });

  it("starts on the first day and stops after 60", () => {
    expect(journeysToOpen([pos(1, "2026-12-12", null)], today)).toHaveLength(1);
    expect(journeysToOpen([pos(1, "2026-10-13", null)], today)).toHaveLength(1);
    expect(journeysToOpen([pos(1, "2026-10-12", null)], today)).toEqual([]);
  });

  it("waits for a role that hasn't started, and ignores undated roles", () => {
    expect(journeysToOpen([pos(1, "2026-12-13", null)], today)).toEqual([]);
    expect(journeysToOpen([pos(1, null, null)], today)).toEqual([]);
  });

  it("counts from the first role only, so a new role for an old member opens nothing", () => {
    expect(journeysToOpen([pos(1, "2025-08-01", "2026-07-31"), pos(1, "2026-12-01", null)], today)).toEqual([]);
  });

  it("puts a newcomer under their LC when an MC role starts the same day", () => {
    const [o] = journeysToOpen([pos(1, "2026-12-01", null, 182, "MC"), pos(1, "2026-12-01", null, 1002)], today);
    expect(o.officeId).toBe(1002);
  });

  it("opens offboarding the day after the last role ends", () => {
    expect(journeysToOpen([pos(1, "2025-08-01", "2026-12-12")], today)).toEqual([]);
    expect(journeysToOpen([pos(1, "2025-08-01", "2026-12-11"), pos(1, "2025-08-01", "2026-06-30", 182, "MC")], today)).toEqual([
      { personId: 1, officeId: 1001, kind: "OFFBOARDING", startsOn: d("2026-12-11") },
    ]);
  });

  it("leaves people who left more than 60 days ago alone", () => {
    expect(journeysToOpen([pos(1, "2025-08-01", "2026-10-12")], today)).toEqual([]);
  });

  it("opens only offboarding for someone who left within weeks of joining", () => {
    expect(journeysToOpen([pos(1, "2026-11-01", "2026-12-01")], today).map((o) => o.kind)).toEqual(["OFFBOARDING"]);
  });

  it("treats each person separately", () => {
    const opened = journeysToOpen([pos(1, "2026-11-01", null), pos(2, "2025-08-01", "2026-12-01"), pos(3, "2025-08-01", null)], today);
    expect(opened.map((o) => [o.personId, o.kind])).toEqual([
      [1, "ONBOARDING"],
      [2, "OFFBOARDING"],
    ]);
  });
});

describe("stillLeaving", () => {
  const journey = { startsOn: d("2026-11-30") };
  it("is true while every role ended by the journey's date", () => {
    expect(stillLeaving(journey, [pos(1, "2025-08-01", "2026-11-30")])).toBe(true);
  });
  it("is false after a new role or a longer term", () => {
    expect(stillLeaving(journey, [pos(1, "2025-08-01", "2026-11-30"), pos(1, "2027-01-01", null)])).toBe(false);
    expect(stillLeaving(journey, [pos(1, "2025-08-01", "2027-01-31")])).toBe(false);
  });
});

describe("dueOn", () => {
  it("counts from the start, or from today for a checklist opened late", () => {
    expect(dueOn(d("2026-12-12"), today, 3)).toEqual(d("2026-12-15"));
    expect(dueOn(d("2026-11-01"), today, 3)).toEqual(d("2026-12-15"));
  });
});
