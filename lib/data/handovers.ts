import "server-only";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { beirutDay, officeLabel } from "@/lib/format";

const isCurrent = (p: { startsOn: Date | null; endsOn: Date | null }, today: Date) =>
  (p.startsOn === null || p.startsOn <= today) && (p.endsOn === null || p.endsOn >= today);

// Your roles with what you wrote, and for the roles you hold now, what the people before you wrote.
export async function getHandovers(actor: Actor, now = new Date()) {
  const today = beirutDay(now);
  const mine = await db().position.findMany({
    where: { personId: actor.personId },
    select: {
      id: true,
      title: true,
      function: true,
      officeId: true,
      startsOn: true,
      endsOn: true,
      office: { select: { name: true, kind: true } },
      handover: { select: { body: true, updatedAt: true } },
    },
    orderBy: [{ startsOn: { sort: "desc", nulls: "last" } }],
  });

  const roles = await Promise.all(
    mine.map(async (p) => {
      const current = isCurrent(p, today);
      const before = current
        ? await db().handover.findMany({
            where: {
              position: {
                personId: { not: actor.personId },
                officeId: p.officeId,
                title: { equals: p.title, mode: "insensitive" },
                function: p.function === null ? null : { equals: p.function, mode: "insensitive" },
                OR: [{ startsOn: null }, { startsOn: { lt: p.startsOn ?? today } }],
              },
            },
            select: {
              body: true,
              updatedAt: true,
              position: { select: { startsOn: true, endsOn: true, person: { select: { fullName: true } } } },
            },
            orderBy: { position: { endsOn: { sort: "desc", nulls: "last" } } },
          })
        : [];
      return {
        positionId: p.id,
        title: p.title,
        office: officeLabel(p.office),
        startsOn: p.startsOn,
        endsOn: p.endsOn,
        current,
        handover: p.handover,
        before: before.map((h) => ({
          fullName: h.position.person.fullName,
          startsOn: h.position.startsOn,
          endsOn: h.position.endsOn,
          body: h.body,
          updatedAt: h.updatedAt,
        })),
      };
    }),
  );
  return roles;
}

// An empty text removes the handover.
export async function saveHandover(actor: Actor, positionId: number, body: string): Promise<void> {
  const position = await db().position.findUnique({ where: { id: positionId }, select: { personId: true } });
  if (!position || position.personId !== actor.personId) throw new Forbidden();
  if (!body) {
    await db().handover.deleteMany({ where: { positionId } });
    return;
  }
  await db().handover.upsert({ where: { positionId }, create: { positionId, body }, update: { body } });
}

export async function hasHandover(actor: Actor): Promise<boolean> {
  return (await db().handover.count({ where: { position: { personId: actor.personId } } })) > 0;
}
