import { describe, expect, it } from "vitest";

import { dayOutcomes, overall, updatesState } from "@/lib/platform/health";

// 11:00 in Beirut; the schedule runs at 03:17 Beirut time in winter.
const now = new Date("2026-12-12T09:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const ok = (h: number) => ({ startedAt: hoursAgo(h), finishedAt: hoursAgo(h - 0.05), status: "SUCCEEDED" as const });
const failed = (h: number) => ({ startedAt: hoursAgo(h), finishedAt: hoursAgo(h - 0.05), status: "FAILED" as const });
const running = (h: number) => ({ startedAt: hoursAgo(h), finishedAt: null, status: "RUNNING" as const });

describe("member updates", () => {
  it("is up to date after last night's run, and late after a day without one", () => {
    expect(updatesState([ok(8)], ok(8), now)).toEqual({ updates: "ok", lastUpdate: ok(8).finishedAt });
    expect(updatesState([ok(27)], ok(27), now).updates).toBe("late");
    expect(updatesState([], ok(24 * 20), now).updates).toBe("late");
  });

  it("fails when the latest finished run failed or never finished, until one succeeds", () => {
    expect(updatesState([ok(8), failed(2)], ok(8), now).updates).toBe("failed");
    expect(updatesState([ok(8), running(0.5)], ok(8), now).updates).toBe("failed");
    expect(updatesState([failed(8), ok(1)], ok(1), now).updates).toBe("ok");
  });

  it("ignores a run that is still going", () => {
    expect(updatesState([ok(8), running(0.05)], ok(8), now).updates).toBe("ok");
  });

  it("says when there has never been an update", () => {
    expect(updatesState([], null, now)).toEqual({ updates: "none", lastUpdate: null });
    expect(updatesState([failed(3)], null, now).updates).toBe("failed");
  });
});

describe("the last 14 days", () => {
  it("has one entry per Beirut day, oldest first, ending today", () => {
    const days = dayOutcomes([], now);
    expect(days).toHaveLength(14);
    expect(days[0].day).toBe("2026-11-29");
    expect(days.at(-1)).toEqual({ day: "2026-12-12", outcome: "waiting" });
    expect(days.slice(0, -1).every((d) => d.outcome === "missed")).toBe(true);
  });

  it("counts a day as updated if any run succeeded, and failed if none did", () => {
    const days = dayOutcomes([failed(30), ok(29), failed(54), running(0.05)], now);
    expect(days.at(-2)).toEqual({ day: "2026-12-11", outcome: "updated" });
    expect(days.at(-3)).toEqual({ day: "2026-12-10", outcome: "failed" });
    expect(days.at(-1)?.outcome).toBe("waiting");
  });

  it("puts a run just after midnight in Beirut on the new day", () => {
    const days = dayOutcomes([{ startedAt: new Date("2026-12-11T22:30:00Z"), finishedAt: new Date("2026-12-11T22:33:00Z"), status: "SUCCEEDED" }], now);
    expect(days.at(-1)?.outcome).toBe("updated");
    expect(days.at(-2)?.outcome).toBe("missed");
  });
});

describe("overall", () => {
  it("is down only with the database, and has problems when anything else is wrong", () => {
    expect(overall({ database: "down", signIn: "ok", updates: "unknown" })).toBe("down");
    expect(overall({ database: "ok", signIn: "down", updates: "ok" })).toBe("degraded");
    expect(overall({ database: "ok", signIn: "ok", updates: "late" })).toBe("degraded");
    expect(overall({ database: "ok", signIn: "ok", updates: "failed" })).toBe("degraded");
    expect(overall({ database: "ok", signIn: "ok", updates: "none" })).toBe("ok");
  });
});
