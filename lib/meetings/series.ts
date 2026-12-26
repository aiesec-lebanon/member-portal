export type Repeat = "NONE" | "WEEKLY" | "FORTNIGHTLY" | "MONTHLY";

export const MAX_SERIES = 26;

const DAY = 86_400_000;
const parse = (date: string) => new Date(`${date}T00:00:00Z`);
const format = (d: Date) => d.toISOString().slice(0, 10);

export const shiftDate = (date: string, days: number) => format(new Date(parse(date).getTime() + days * DAY));
export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / DAY);

// Same day of the month, or the month's last day when it is shorter.
function addMonths(date: string, months: number): string {
  const d = parse(date);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return format(target);
}

const nth = (first: string, repeat: Repeat, n: number) =>
  repeat === "MONTHLY" ? addMonths(first, n) : shiftDate(first, n * (repeat === "FORTNIGHTLY" ? 14 : 7));

// Calendar dates (YYYY-MM-DD) of a series, ending on a day or after a number of meetings.
// Stops one past MAX_SERIES so callers can tell a series is too long.
export function seriesDates(first: string, repeat: Repeat, end: { until?: string | null; times?: number | null }): string[] {
  if (repeat === "NONE") return [first];
  const dates: string[] = [];
  for (let n = 0; dates.length <= MAX_SERIES; n++) {
    const date = nth(first, repeat, n);
    if (end.until ? date > end.until : n >= (end.times ?? 1)) break;
    dates.push(date);
  }
  return dates;
}
