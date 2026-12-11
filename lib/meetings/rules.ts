export type Mark = "PRESENT" | "LATE" | "EXCUSED" | "ABSENT";

const HOUR = 3_600_000;
export const MARK_FROM_HOURS = 1;
export const MARK_UNTIL_DAYS = 14;

// Attendance opens an hour before the start and closes two weeks after.
export function canMarkAt(meeting: { startsAt: Date; cancelledAt: Date | null }, now: Date): boolean {
  if (meeting.cancelledAt) return false;
  const start = meeting.startsAt.getTime();
  return now.getTime() >= start - MARK_FROM_HOURS * HOUR && now.getTime() <= start + MARK_UNTIL_DAYS * 24 * HOUR;
}

// A meeting's length in hours, to the nearest tenth.
export const meetingHours = (startsAt: Date, endsAt: Date) => Math.max(0, Math.round(((endsAt.getTime() - startsAt.getTime()) / HOUR) * 10) / 10);

export const attended = (mark: Mark | null) => mark === "PRESENT" || mark === "LATE";

// Share of marked meetings attended; excused ones don't count either way.
export function attendanceRate(marks: (Mark | null)[]): number | null {
  const counted = marks.filter((m) => m !== null && m !== "EXCUSED");
  if (counted.length === 0) return null;
  return Math.round((counted.filter(attended).length / counted.length) * 100);
}

// AIESEC in Lebanon terms run July to June, from midnight in Beirut (UTC+3 in summer).
export function termBounds(term: string): { from: Date; to: Date } | null {
  const match = /^(\d{2})\.(\d{2})$/.exec(term);
  if (!match || (Number(match[1]) + 1) % 100 !== Number(match[2])) return null;
  const start = 2000 + Number(match[1]);
  return { from: new Date(Date.UTC(start, 5, 30, 21)), to: new Date(Date.UTC(start + 1, 5, 30, 21)) };
}
