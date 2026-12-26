import "server-only";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { beirutDay } from "@/lib/format";
import type { AwayReason } from "@/lib/generated/prisma/enums";

export type AwayInput = { startsOn: Date; endsOn: Date; reason: AwayReason; note: string | null };

// Your away periods that haven't ended yet.
export async function myAway(actor: Actor, now = new Date()) {
  return db().awayPeriod.findMany({
    where: { personId: actor.personId, endsOn: { gte: beirutDay(now) } },
    select: { id: true, startsOn: true, endsOn: true, reason: true, note: true },
    orderBy: { startsOn: "asc" },
  });
}

export async function addAway(actor: Actor, input: AwayInput): Promise<void> {
  if (actor.standing !== "current") throw new Forbidden();
  await db().awayPeriod.create({ data: { ...input, personId: actor.personId } });
}

export async function deleteAway(actor: Actor, id: string): Promise<void> {
  const { count } = await db().awayPeriod.deleteMany({ where: { id, personId: actor.personId } });
  if (count === 0) throw new Forbidden();
}
