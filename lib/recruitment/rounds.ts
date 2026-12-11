import { beirutDay } from "@/lib/format";

export type RoundDates = { id: string; name: string; opensOn: Date; closesOn: Date };

// The latest round that has opened; before the first one opens, the next to open.
export function roundFor<T extends RoundDates>(rounds: T[], at: Date): T | null {
  const day = beirutDay(at).getTime();
  const opened = rounds.filter((r) => r.opensOn.getTime() <= day).sort((a, b) => b.opensOn.getTime() - a.opensOn.getTime());
  if (opened.length) return opened[0];
  return rounds.filter((r) => r.opensOn.getTime() > day).sort((a, b) => a.opensOn.getTime() - b.opensOn.getTime())[0] ?? null;
}

export function roundState(round: RoundDates, now: Date): "upcoming" | "open" | "closed" {
  const day = beirutDay(now).getTime();
  if (round.opensOn.getTime() > day) return "upcoming";
  return round.closesOn.getTime() >= day ? "open" : "closed";
}

export const KEEP_MONTHS = { usual: 3, kept: 12 };

export function addMonths(date: Date, months: number): Date {
  const out = new Date(date);
  out.setUTCMonth(out.getUTCMonth() + months);
  return out;
}

// Kept means not selected, with the applicant's consent to be considered next round.
export function deleteOn(closesOn: Date, kept: boolean): Date {
  return addMonths(closesOn, kept ? KEEP_MONTHS.kept : KEEP_MONTHS.usual);
}
