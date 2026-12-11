import { type AccessPosition, resolveAccess } from "@/lib/access/roles";
import { createSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/data/audit";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { GisClient, GisPosition } from "@/lib/gis/client";

export type SignInResult = { ok: true; personId: number; token: string; expiresAt: Date } | { ok: false; reason: "not_member" };

function toStored(p: GisPosition) {
  return {
    personId: p.personId,
    officeId: p.officeId,
    title: p.title,
    roleName: p.roleName,
    function: p.function,
    status: p.status,
    startsOn: p.startsOn,
    endsOn: p.endsOn,
  };
}

export async function storedPositions(prisma: Pick<PrismaClient, "position">, personId: number): Promise<(AccessPosition & { id: number })[]> {
  const rows = await prisma.position.findMany({ where: { personId }, include: { office: { select: { kind: true } } } });
  return rows.map(({ office, ...p }) => ({ ...p, officeKind: office.kind }));
}

// The member's token is used for this one GIS call and then dropped.
export async function signIn(
  prisma: PrismaClient,
  gis: Pick<GisClient, "currentPerson">,
  userToken: string,
  now = new Date(),
): Promise<SignInResult> {
  const person = await gis.currentPerson(userToken);

  // Synced offices are the ones under AIESEC in Lebanon; positions elsewhere give nothing.
  const offices = await prisma.office.findMany({
    where: { id: { in: [...new Set(person.positions.map((p) => p.officeId))] } },
    select: { id: true, kind: true },
  });
  const kindOf = new Map(offices.map((o) => [o.id, o.kind]));
  const current = person.positions.filter((p) => kindOf.has(p.officeId));

  const merged = new Map<number, AccessPosition>((await storedPositions(prisma, person.id)).map((p) => [p.id, p]));
  for (const p of current) merged.set(p.id, { ...toStored(p), officeKind: kindOf.get(p.officeId)! });

  const rules = await prisma.roleRule.findMany({ where: { active: true } });
  const { standing } = resolveAccess([...merged.values()], rules, now);

  if (standing === "none") {
    await recordAudit(prisma, { actorPersonId: person.id, action: "auth.denied", at: now });
    return { ok: false, reason: "not_member" };
  }

  return prisma.$transaction(async (tx) => {
    const details = { fullName: person.fullName, optOutOfStatistics: person.optOutOfStatistics, lastActiveAt: now, purgedAt: null };
    await tx.person.upsert({ where: { id: person.id }, create: { id: person.id, ...details }, update: details });
    for (const p of current) {
      await tx.position.upsert({ where: { id: p.id }, create: { id: p.id, ...toStored(p) }, update: toStored(p) });
    }
    const session = await createSession(tx, person.id, now);
    await recordAudit(tx, { actorPersonId: person.id, action: "auth.sign_in", meta: { standing }, at: now });
    return { ok: true as const, personId: person.id, ...session };
  });
}
