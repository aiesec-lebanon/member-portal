import { describe, expect, it } from "vitest";

import { failureText, runOutcome, syncBlock, syncSummary } from "@/lib/platform/sync";

const now = new Date("2026-12-12T12:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);
const run = (startedAt: Date, status: "RUNNING" | "SUCCEEDED" | "FAILED" = "SUCCEEDED", requestedById: number | null = 45) => ({ startedAt, status, requestedById });

describe("sync now", () => {
  it("waits for a run that started in the last ten minutes", () => {
    expect(syncBlock([run(minutesAgo(9), "RUNNING")], now)).toBe("running");
    expect(syncBlock([run(minutesAgo(11), "RUNNING")], now)).toBeNull();
  });

  it("allows six manual runs an hour; the schedule doesn't count", () => {
    const six = [5, 10, 20, 30, 40, 50].map((m) => run(minutesAgo(m)));
    expect(syncBlock(six, now)).toBe("limit");
    expect(syncBlock(six.slice(1), now)).toBeNull();
    expect(syncBlock([...six.slice(1), run(minutesAgo(2), "SUCCEEDED", null)], now)).toBeNull();
    expect(syncBlock([...six.slice(1), run(minutesAgo(61))], now)).toBeNull();
  });

  it("names how a run ended, including one that never finished", () => {
    expect(runOutcome(run(minutesAgo(1), "RUNNING"), now)).toBe("running");
    expect(runOutcome(run(minutesAgo(30), "RUNNING"), now)).toBe("unfinished");
    expect(runOutcome(run(minutesAgo(30), "FAILED"), now)).toBe("failed");
    expect(runOutcome(run(minutesAgo(30)), now)).toBe("succeeded");
  });

  it("sums up what changed in words", () => {
    expect(syncSummary({ people: 214, positions: 1, revoked: 0, journeysOpened: 2, journeysClosed: 1 })).toEqual(["214 people", "1 position", "2 checklists opened", "1 checklist closed"]);
    expect(syncSummary({ people: 1, positions: 3, revoked: 1 })).toEqual(["1 person", "3 positions", "1 leaver signed out"]);
    expect(syncSummary(null)).toEqual([]);
  });

  it("blames GIS or the portal without technical detail", () => {
    expect(failureText("officePositions")).toBe("AIESEC's member data didn't answer.");
    expect(failureText("unexpected")).toBe("Something went wrong in the portal.");
  });
});
