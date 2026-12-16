export const RUNNING_FOR_MS = 10 * 60_000;
export const SYNCS_PER_HOUR = 6;
const HOUR = 60 * 60_000;

type Run = { startedAt: Date; status: "RUNNING" | "SUCCEEDED" | "FAILED"; requestedById: number | null };

// A run that never finished (its function timed out) stops blocking after ten minutes.
export const stillRunning = (run: Pick<Run, "startedAt" | "status">, now: Date) =>
  run.status === "RUNNING" && now.getTime() - run.startedAt.getTime() < RUNNING_FOR_MS;

export function syncBlock(runs: Run[], now: Date): "running" | "limit" | null {
  if (runs.some((r) => stillRunning(r, now))) return "running";
  const manual = runs.filter((r) => r.requestedById !== null && now.getTime() - r.startedAt.getTime() < HOUR);
  return manual.length >= SYNCS_PER_HOUR ? "limit" : null;
}

export type SyncCounts = {
  people?: number;
  positions?: number;
  revoked?: number;
  journeysOpened?: number;
  journeysClosed?: number;
  full?: boolean;
  clickupTasks?: number;
  clickupFailed?: number;
};

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export function syncSummary(counts: SyncCounts | null): string[] {
  if (!counts || counts.people === undefined) return [];
  const lines = [plural(counts.people, "person", "people"), plural(counts.positions ?? 0, "position", "positions")];
  if (counts.revoked) lines.push(`${plural(counts.revoked, "leaver", "leavers")} signed out`);
  if (counts.journeysOpened) lines.push(`${plural(counts.journeysOpened, "checklist", "checklists")} opened`);
  if (counts.journeysClosed) lines.push(`${plural(counts.journeysClosed, "checklist", "checklists")} closed`);
  if (counts.clickupTasks !== undefined) lines.push(plural(counts.clickupTasks, "ClickUp task", "ClickUp tasks"));
  if (counts.clickupFailed) lines.push(`${plural(counts.clickupFailed, "ClickUp list", "ClickUp lists")} failed`);
  return lines;
}

export type RunOutcome = "running" | "succeeded" | "failed" | "unfinished";

export function runOutcome(run: Pick<Run, "startedAt" | "status">, now: Date): RunOutcome {
  if (run.status === "SUCCEEDED") return "succeeded";
  if (run.status === "FAILED") return "failed";
  return stillRunning(run, now) ? "running" : "unfinished";
}

// GIS errors carry the operation that failed; anything else is ours.
export const failureText = (code: string | null) =>
  code === "unexpected" || code === null ? "Something went wrong in the portal." : "AIESEC's member data didn't answer.";
