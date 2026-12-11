import "server-only";

import { cache } from "react";

import { type Actor, authorize, can } from "@/lib/access/policy";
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

export type PersonDetailsView = {
  phone: string | null;
  email: string | null;
  birthday: Date | null;
  university: string | null;
  fieldOfStudy: string | null;
  graduationYear: number | null;
  updatedAt: Date;
};

// Only for the person, their president and people leads.
export type PersonPrivate = { emergency: { name: string; relation: string | null; phone: string | null } | null; lastSignIn: Date | null };

export type PersonProfile = { id: number; fullName: string; positions: RolePosition[]; details: PersonDetailsView | null; private: PersonPrivate | null };

// Positions run newest first, with current ones leading. Throws Forbidden if the actor may not see this person.
export async function getPersonProfile(actor: Actor, personId: number, now = new Date()): Promise<PersonProfile | null> {
  const person = await db().person.findFirst({
    where: { id: personId, purgedAt: null },
    select: {
      id: true,
      fullName: true,
      lastActiveAt: true,
      details: { include: { university: { select: { title: true, note: true } } } },
      positions: { include: { office: { select: { name: true, kind: true } } }, orderBy: [{ startsOn: { sort: "desc", nulls: "last" } }, { id: "desc" }] },
    },
  });
  if (!person) return null;
  const scope = { personId, positions: person.positions };
  authorize(actor, { action: "person.read", person: scope });
  const d = person.details;

  const positions = person.positions.map((p) => ({
    id: p.id,
    title: p.title,
    function: p.function,
    office: p.office,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
    current: isActive({ ...p, officeKind: p.office.kind }, now),
  }));
  return {
    id: person.id,
    fullName: person.fullName,
    positions: [...positions.filter((p) => p.current), ...positions.filter((p) => !p.current)],
    details: d && {
      phone: d.phone,
      email: d.email,
      birthday: d.birthday,
      university: d.university ? (d.university.note ? `${d.university.title} (${d.university.note})` : d.university.title) : d.universityOther,
      fieldOfStudy: d.fieldOfStudy,
      graduationYear: d.graduationYear,
      updatedAt: d.updatedAt,
    },
    private: can(actor, { action: "person.private", person: scope })
      ? {
          emergency: d?.emergencyName ? { name: d.emergencyName, relation: d.emergencyRelation, phone: d.emergencyPhone } : null,
          lastSignIn: person.lastActiveAt,
        }
      : null,
  };
}

// Cached per request: the layout and the page both need it.
export const getMyProfile = cache(async (actor: Actor): Promise<PersonProfile> => {
  const me = await getPersonProfile(actor, actor.personId);
  if (!me) throw new Error("Signed-in person has no record");
  return me;
});
