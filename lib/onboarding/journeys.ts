import type { JourneyKind } from "@/lib/generated/prisma/enums";

import { JOURNEY_WINDOW_DAYS } from "./defaults";

export type DatedPosition = { personId: number; officeId: number; officeKind: "MC" | "LC"; startsOn: Date | null; endsOn: Date | null };
export type Opening = { personId: number; officeId: number; kind: JourneyKind; startsOn: Date };

const DAY = 86_400_000;
export const addDays = (day: Date, days: number) => new Date(day.getTime() + days * DAY);

// An LC position wins over an MC one that starts or ends the same day.
const lcFirst = (a: DatedPosition, b: DatedPosition) => (a.officeKind === b.officeKind ? 0 : a.officeKind === "LC" ? -1 : 1);

// Newcomers: the first position started in the window. Leavers: every position has ended, the last one in the window.
export function journeysToOpen(positions: DatedPosition[], today: Date): Opening[] {
  const since = addDays(today, -JOURNEY_WINDOW_DAYS);
  const byPerson = Map.groupBy(positions, (p) => p.personId);
  const openings: Opening[] = [];
  for (const [personId, held] of byPerson) {
    if (held.every((p) => p.endsOn !== null && p.endsOn < today)) {
      const last = [...held].sort((a, b) => b.endsOn!.getTime() - a.endsOn!.getTime() || lcFirst(a, b))[0];
      if (last.endsOn! >= since) openings.push({ personId, officeId: last.officeId, kind: "OFFBOARDING", startsOn: last.endsOn! });
      continue;
    }
    const first = held.filter((p) => p.startsOn !== null).sort((a, b) => a.startsOn!.getTime() - b.startsOn!.getTime() || lcFirst(a, b))[0];
    if (first && first.startsOn! >= since && first.startsOn! <= today) {
      openings.push({ personId, officeId: first.officeId, kind: "ONBOARDING", startsOn: first.startsOn! });
    }
  }
  return openings;
}

// A leaver who takes a new position, or whose term is extended, is no longer leaving.
export function stillLeaving(journey: { startsOn: Date }, held: DatedPosition[]): boolean {
  return held.every((p) => p.endsOn !== null && p.endsOn <= journey.startsOn);
}

// Checklists opened late count from the day they open, so nothing is overdue on day one.
export const dueOn = (startsOn: Date, today: Date, days: number) => addDays(startsOn > today ? startsOn : today, days);
