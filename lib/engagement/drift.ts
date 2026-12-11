import type { AttendanceMark } from "@/lib/generated/prisma/enums";

const DAY = 86_400_000;
export const ABSENCES = 2;
export const QUIET_DAYS = 30;
export const CHECKED_DAYS = 30;

export type DriftFacts = {
  // Marks of the meetings they were expected at, newest first; unmarked meetings left out.
  marks: AttendanceMark[];
  lastActiveAt: Date | null;
  // When their current roles began.
  since: Date;
  lastCheckIn: Date | null;
};

// Why someone might need a check-in; empty when nothing stands out or a check-in is recent.
export function driftReasons(f: DriftFacts, now: Date): string[] {
  if (f.lastCheckIn && now.getTime() - f.lastCheckIn.getTime() < CHECKED_DAYS * DAY) return [];
  const reasons: string[] = [];
  if (f.marks.length >= ABSENCES && f.marks.slice(0, ABSENCES).every((m) => m === "ABSENT")) reasons.push(`Absent from the last ${ABSENCES} meetings`);
  const quiet = Math.floor((now.getTime() - (f.lastActiveAt ?? f.since).getTime()) / DAY);
  if (quiet >= QUIET_DAYS) reasons.push(f.lastActiveAt ? `No sign-in for ${quiet} days` : "Hasn't signed in yet");
  return reasons;
}
