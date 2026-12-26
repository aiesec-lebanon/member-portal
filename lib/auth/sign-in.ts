import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type AccessPosition, resolveAccess } from "@/lib/access/roles";
import { createSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/data/audit";
import { positionRow, storedPositions } from "@/lib/data/people";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { OfficeKind } from "@/lib/generated/prisma/enums";
import { GisError, type GisClient, type GisPosition } from "@/lib/gis/client";
import { openJourneys } from "@/lib/jobs/journeys";
import { log } from "@/lib/log";
import { type DetailsValues, expaUpdate, fromExpa } from "@/lib/people/details";

export type SignInResult = { ok: true; personId: number; token: string; expiresAt: Date } | { ok: false; reason: "not_member" };

// The member's token is used for these GIS calls and then dropped.
export async function signIn(
  prisma: PrismaClient,
  gis: Pick<GisClient, "currentPerson" | "currentPersonDetails">,
  userToken: string,
  now = new Date(),
): Promise<SignInResult> {
  const person = await gis.currentPerson(userToken);

  // Offices under AIESEC in Lebanon count; positions elsewhere give nothing.
  const known = await prisma.office.findMany({
    where: { id: { in: person.positions.flatMap((p) => [p.officeId, p.officeParentId ?? p.officeId]) } },
    select: { id: true, kind: true },
  });
  const kindOf = new Map<number, OfficeKind>(known.map((o) => [o.id, o.kind]));
  // Before the first sync the office table is empty, so GIS's own office tree decides.
  const unsynced = person.positions.filter((p) => !kindOf.has(p.officeId) && underLebanon(p, kindOf));
  for (const p of unsynced) kindOf.set(p.officeId, p.officeId === MC_OFFICE_ID ? "MC" : "LC");
  const current = person.positions.filter((p) => kindOf.has(p.officeId));

  const merged = new Map<number, AccessPosition>((await storedPositions(prisma, person.id)).map((p) => [p.id, p]));
  for (const p of current) merged.set(p.id, { ...positionRow(p), officeKind: kindOf.get(p.officeId)! });

  const rules = await prisma.roleRule.findMany({ where: { active: true } });
  const { standing } = resolveAccess([...merged.values()], rules, now);

  if (standing === "none") {
    await recordAudit(prisma, { actorPersonId: person.id, action: "auth.denied", at: now });
    return { ok: false, reason: "not_member" };
  }
  const expa = standing === "current" ? await readExpaDetails(prisma, gis, userToken, now) : null;

  const result = await prisma.$transaction(async (tx) => {
    const record = { fullName: person.fullName, optOutOfStatistics: person.optOutOfStatistics, lastActiveAt: now, purgedAt: null };
    await tx.person.upsert({ where: { id: person.id }, create: { id: person.id, ...record }, update: record });
    if (expa) await saveExpaDetails(tx, person.id, expa);
    if (unsynced.length > 0) await saveOffices(tx, unsynced);
    for (const p of current) {
      await tx.position.upsert({ where: { id: p.id }, create: { id: p.id, ...positionRow(p) }, update: positionRow(p) });
    }
    const session = await createSession(tx, person.id, now);
    await recordAudit(tx, { actorPersonId: person.id, action: "auth.sign_in", meta: { standing }, at: now });
    return { ok: true as const, personId: person.id, ...session };
  });
  await openJourneys(prisma, now, [person.id]).catch((error) => log.error("sign_in.journeys_failed", { error }));
  return result;
}

// Missing details never stop a sign-in.
async function readExpaDetails(prisma: PrismaClient, gis: Pick<GisClient, "currentPersonDetails">, token: string, now: Date) {
  try {
    const [raw, universities] = await Promise.all([
      gis.currentPersonDetails(token),
      prisma.contentItem.findMany({ where: { section: "UNIVERSITY", visible: true }, select: { id: true, title: true, note: true } }),
    ]);
    return fromExpa(raw, universities, now);
  } catch (error) {
    log.warn("sign_in.details_skipped", { cause: error instanceof GisError ? error.operation : "unexpected" });
    return null;
  }
}

async function saveExpaDetails(tx: Pick<PrismaClient, "personDetails">, personId: number, expa: DetailsValues) {
  const stored = await tx.personDetails.findUnique({ where: { personId }, select: { memberFields: true } });
  const update = expaUpdate(expa, stored?.memberFields ?? []);
  await tx.personDetails.upsert({ where: { personId }, create: { personId, ...update }, update });
}

const underLebanon = (p: GisPosition, known: Map<number, OfficeKind>) =>
  p.officeId === MC_OFFICE_ID || p.officeParentId === MC_OFFICE_ID || (p.officeParentId !== null && known.has(p.officeParentId));

// The MC office first, so a committee's parent exists before the committee.
async function saveOffices(tx: Pick<PrismaClient, "office">, positions: GisPosition[]) {
  await tx.office.upsert({ where: { id: MC_OFFICE_ID }, create: { id: MC_OFFICE_ID, name: "AIESEC in Lebanon", kind: "MC" }, update: {} });
  for (const p of positions.filter((p) => p.officeId !== MC_OFFICE_ID)) {
    const data = { name: p.officeName, tag: p.officeTag, kind: "LC" as const, parentId: p.officeParentId };
    await tx.office.upsert({ where: { id: p.officeId }, create: { id: p.officeId, ...data }, update: {} });
  }
}
