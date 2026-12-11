import "server-only";

import { cache } from "react";

import { type Actor, authorize } from "@/lib/access/policy";
import { isActive } from "@/lib/access/roles";
import { db } from "@/lib/db";
import type { OfficeKind } from "@/lib/generated/prisma/enums";

export type RolePosition = {
  id: number;
  title: string;
  function: string | null;
  office: { name: string; kind: OfficeKind };
  startsOn: Date | null;
  endsOn: Date | null;
  current: boolean;
};

export type PersonProfile = { id: number; fullName: string; positions: RolePosition[] };

// Positions run newest first, with current ones leading. Throws Forbidden if the actor may not see this person.
export async function getPersonProfile(actor: Actor, personId: number, now = new Date()): Promise<PersonProfile | null> {
  const person = await db().person.findFirst({
    where: { id: personId, purgedAt: null },
    select: {
      id: true,
      fullName: true,
      positions: { include: { office: { select: { name: true, kind: true } } }, orderBy: [{ startsOn: { sort: "desc", nulls: "last" } }, { id: "desc" }] },
    },
  });
  if (!person) return null;
  authorize(actor, { action: "person.read", person: { personId, positions: person.positions } });

  const positions = person.positions.map((p) => ({
    id: p.id,
    title: p.title,
    function: p.function,
    office: p.office,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
    current: isActive({ ...p, officeKind: p.office.kind }, now),
  }));
  return { id: person.id, fullName: person.fullName, positions: [...positions.filter((p) => p.current), ...positions.filter((p) => !p.current)] };
}

// Cached per request: the layout and the page both need it.
export const getMyProfile = cache(async (actor: Actor): Promise<PersonProfile> => {
  const me = await getPersonProfile(actor, actor.personId);
  if (!me) throw new Error("Signed-in person has no record");
  return me;
});
