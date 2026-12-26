import "server-only";

import type { Actor } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { isTour } from "@/lib/tours";

export async function toursSeen(personId: number): Promise<string[]> {
  const rows = await db().tourSeen.findMany({ where: { personId }, select: { tour: true } });
  return rows.map((r) => r.tour);
}

// The first showing counts; the tour button replays it without a record.
export async function markTourSeen(actor: Actor & { viewing?: string }, tour: string) {
  if (actor.viewing || !isTour(tour)) return;
  await db().tourSeen.createMany({ data: [{ personId: actor.personId, tour }], skipDuplicates: true });
}
