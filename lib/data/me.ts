import "server-only";

import { cache } from "react";

import type { Actor } from "@/lib/access/policy";
import { isActive } from "@/lib/access/roles";
import { db } from "@/lib/db";
import type { OfficeKind } from "@/lib/generated/prisma/enums";

export type MyPosition = {
  id: number;
  title: string;
  function: string | null;
  office: { name: string; kind: OfficeKind };
  startsOn: Date | null;
  endsOn: Date | null;
  current: boolean;
};

export type MyProfile = { fullName: string; positions: MyPosition[] };

// Newest first; current positions lead. Cached per request: the layout and page both use it.
export const getMyProfile = cache(async (actor: Actor, now = new Date()): Promise<MyProfile> => {
  const person = await db().person.findUniqueOrThrow({
    where: { id: actor.personId },
    select: {
      fullName: true,
      positions: { include: { office: { select: { name: true, kind: true } } }, orderBy: [{ startsOn: { sort: "desc", nulls: "last" } }, { id: "desc" }] },
    },
  });
  const positions = person.positions.map((p) => ({
    id: p.id,
    title: p.title,
    function: p.function,
    office: p.office,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
    current: isActive({ ...p, officeKind: p.office.kind }, now),
  }));
  return { fullName: person.fullName, positions: [...positions.filter((p) => p.current), ...positions.filter((p) => !p.current)] };
});
