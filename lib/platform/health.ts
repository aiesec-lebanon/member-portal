import { beirutDay } from "@/lib/format";
import { stillRunning } from "@/lib/platform/sync";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
export const HISTORY_DAYS = 14;
// The schedule runs once a day; two hours of slack for GitHub's queue.
export const LATE_AFTER_MS = 26 * HOUR;

export type Updates = "ok" | "late" | "failed" | "none" | "unknown";
export type DayOutcome = "updated" | "failed" | "missed" | "waiting";

// Dates are ISO strings: the result is cached as JSON. No error text, counts, versions or addresses.
export type Health = {
  checkedAt: string;
  database: "ok" | "down";
  signIn: "ok" | "down";
  updates: Updates;
  lastUpdate: string | null;
  days: { day: string; outcome: DayOutcome }[];
};

export type Overall = "ok" | "degraded" | "down";

type Run = { startedAt: Date; finishedAt: Date | null; status: "RUNNING" | "SUCCEEDED" | "FAILED" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const endOf = (run: Run) => run.finishedAt ?? run.startedAt;

// A newer failure than the last success is a failure, even while that success is recent.
export function updatesState(runs: Run[], lastSuccess: Run | null, now: Date): { updates: Updates; lastUpdate: Date | null } {
  const lastUpdate = lastSuccess ? endOf(lastSuccess) : null;
  const settled = runs.filter((r) => !stillRunning(r, now)).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  const latest = settled[0];
  if (latest && latest.status !== "SUCCEEDED" && (!lastSuccess || latest.startedAt > lastSuccess.startedAt)) return { updates: "failed", lastUpdate };
  if (!lastUpdate) return { updates: "none", lastUpdate };
  return { updates: now.getTime() - lastUpdate.getTime() > LATE_AFTER_MS ? "late" : "ok", lastUpdate };
}

// One entry per Beirut day, oldest first. Today waits until a run has finished.
export function dayOutcomes(runs: Run[], now: Date): Health["days"] {
  const today = beirutDay(now);
  return Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const day = iso(new Date(today.getTime() - (HISTORY_DAYS - 1 - i) * DAY));
    const that = runs.filter((r) => iso(beirutDay(r.startedAt)) === day);
    let outcome: DayOutcome;
    if (that.some((r) => r.status === "SUCCEEDED")) outcome = "updated";
    else if (that.some((r) => !stillRunning(r, now))) outcome = "failed";
    else outcome = day === iso(today) || that.length > 0 ? "waiting" : "missed";
    return { day, outcome };
  });
}

export function overall(health: Pick<Health, "database" | "signIn" | "updates">): Overall {
  if (health.database === "down") return "down";
  if (health.signIn === "down" || health.updates === "failed" || health.updates === "late") return "degraded";
  return "ok";
}
