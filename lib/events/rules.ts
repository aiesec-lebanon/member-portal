import { beirutDay, termOf } from "@/lib/format";

const DAY = 86_400_000;
export const MAX_DAYS = 14;
export const MARK_UNTIL_DAYS = 30;

// Who took part can be marked from the start until a month after the end.
export function canMarkAt(event: { startsAt: Date; endsAt: Date; cancelledAt: Date | null }, now: Date): boolean {
  if (event.cancelledAt) return false;
  return now.getTime() >= event.startsAt.getTime() && now.getTime() <= event.endsAt.getTime() + MARK_UNTIL_DAYS * DAY;
}

// Newest term first, events newest first within it; terms start on 1 July in Beirut.
export function byTerm<T extends { startsAt: Date }>(events: T[]): { term: string; events: T[] }[] {
  const terms = new Map<string, T[]>();
  for (const e of [...events].sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())) {
    const term = termOf(beirutDay(e.startsAt));
    terms.set(term, [...(terms.get(term) ?? []), e]);
  }
  return [...terms].map(([term, events]) => ({ term, events }));
}
