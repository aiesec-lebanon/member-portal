import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";

export type RoundInput = { name: string; opensOn: Date; closesOn: Date };

// The first round also takes in applications that came before there were any rounds.
export async function saveRound(actor: Actor, id: string | null, input: RoundInput): Promise<void> {
  authorize(actor, { action: "recruit.rounds" });
  await db().$transaction(async (tx) => {
    const saved = id ? await tx.recruitmentRound.update({ where: { id }, data: input }) : await tx.recruitmentRound.create({ data: input });
    if (!id) await tx.application.updateMany({ where: { roundId: null }, data: { roundId: saved.id } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.round", targetType: "round", targetId: saved.id, meta: { change: id ? "update" : "create" } });
  });
}

// A round with applications stays; they are deleted on their own schedule.
export async function deleteRound(actor: Actor, id: string): Promise<boolean> {
  authorize(actor, { action: "recruit.rounds" });
  return db().$transaction(async (tx) => {
    if (await tx.application.count({ where: { OR: [{ roundId: id }, { keptFromId: id }] } })) return false;
    const { count } = await tx.recruitmentRound.deleteMany({ where: { id } });
    if (count) await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.round", targetType: "round", targetId: id, meta: { change: "delete" } });
    return count > 0;
  });
}

export async function roundsWithCounts(actor: Actor) {
  authorize(actor, { action: "recruit.see", officeId: null });
  const [rounds, counts] = await Promise.all([
    db().recruitmentRound.findMany({ orderBy: { opensOn: "desc" } }),
    db().application.groupBy({ by: ["roundId"], _count: true }),
  ]);
  return rounds.map((r) => ({ ...r, applications: counts.find((c) => c.roundId === r.id)?._count ?? 0 }));
}

// What the national page says about the AIESEC Forms connection.
export async function formStatus(actor: Actor) {
  authorize(actor, { action: "recruit.see", officeId: null });
  const [test, application] = await Promise.all([
    db().auditEvent.findFirst({ where: { action: "forms.test" }, orderBy: { at: "desc" }, select: { at: true } }),
    db().auditEvent.findFirst({ where: { action: "recruitment.receive" }, orderBy: { at: "desc" }, select: { at: true } }),
  ]);
  return { lastTest: test?.at ?? null, lastApplication: application?.at ?? null };
}

export async function cvsToDelete(actor: Actor) {
  authorize(actor, { action: "recruit.rounds" });
  return db().cvDeletion.findMany({ orderBy: [{ deletedAt: "desc" }, { roundName: "asc" }] });
}

export async function clearCvs(actor: Actor, ids: string[]): Promise<number> {
  authorize(actor, { action: "recruit.rounds" });
  return db().$transaction(async (tx) => {
    const { count } = await tx.cvDeletion.deleteMany({ where: { id: { in: ids } } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.cvs_done", meta: { count } });
    return count;
  });
}
