import "server-only";

import { type Actor, authorize, Forbidden } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { reorder } from "@/lib/data/content";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { JourneyKind, TaskFor } from "@/lib/generated/prisma/enums";
import { ensureJourneySetup } from "@/lib/jobs/journeys";

type Tx = Prisma.TransactionClient;
export type SetupTaskInput = { title: string; details: string; link: string | null; forWhom: TaskFor; dueDays: number };

const audit = (tx: Tx, actor: Actor, officeId: number, change: string) =>
  recordAudit(tx, { actorPersonId: actor.personId, action: "onboarding.setup", targetType: "office", targetId: officeId, meta: { change } });

async function taskOffice(tx: Tx, actor: Actor, id: string) {
  const task = await tx.journeyTaskSetup.findUnique({ where: { id } });
  if (!task) throw new Forbidden();
  authorize(actor, { action: "onboard.setup", officeId: task.officeId });
  return task;
}

export async function getJourneySetup(actor: Actor, officeId: number) {
  authorize(actor, { action: "onboard.setup", officeId });
  const [office, onboarding, offboarding] = await db().$transaction(async (tx) => [
    await tx.office.findUniqueOrThrow({ where: { id: officeId }, select: { name: true, kind: true } }),
    await ensureJourneySetup(tx, officeId, "ONBOARDING"),
    await ensureJourneySetup(tx, officeId, "OFFBOARDING"),
  ]);
  return { office: { id: officeId, label: officeLabel(office) }, tasks: { ONBOARDING: onboarding, OFFBOARDING: offboarding } };
}

// Changes apply to checklists opened from now on; running ones keep their copy.
export async function addSetupTask(actor: Actor, officeId: number, kind: JourneyKind, input: SetupTaskInput): Promise<void> {
  authorize(actor, { action: "onboard.setup", officeId });
  await db().$transaction(async (tx) => {
    const tasks = await ensureJourneySetup(tx, officeId, kind);
    await tx.journeyTaskSetup.create({ data: { ...input, officeId, kind, sortOrder: (tasks.at(-1)?.sortOrder ?? -1) + 1 } });
    await audit(tx, actor, officeId, "task.add");
  });
}

export async function saveSetupTask(actor: Actor, id: string, input: SetupTaskInput): Promise<void> {
  await db().$transaction(async (tx) => {
    const task = await taskOffice(tx, actor, id);
    await tx.journeyTaskSetup.update({ where: { id }, data: input });
    await audit(tx, actor, task.officeId, "task.edit");
  });
}

export async function moveSetupTask(actor: Actor, id: string, direction: "up" | "down"): Promise<void> {
  await db().$transaction(async (tx) => {
    const task = await taskOffice(tx, actor, id);
    const siblings = await tx.journeyTaskSetup.findMany({ where: { officeId: task.officeId, kind: task.kind }, orderBy: { sortOrder: "asc" } });
    const ordered = reorder(siblings, id, direction);
    for (const [sortOrder, t] of ordered.entries()) {
      if (t.sortOrder !== sortOrder) await tx.journeyTaskSetup.update({ where: { id: t.id }, data: { sortOrder } });
    }
    await audit(tx, actor, task.officeId, "task.move");
  });
}

// A checklist needs at least one task, so the last one stays.
export async function removeSetupTask(actor: Actor, id: string): Promise<void> {
  await db().$transaction(async (tx) => {
    const task = await taskOffice(tx, actor, id);
    const count = await tx.journeyTaskSetup.count({ where: { officeId: task.officeId, kind: task.kind } });
    if (count <= 1) throw new Forbidden();
    await tx.journeyTaskSetup.delete({ where: { id } });
    await audit(tx, actor, task.officeId, "task.remove");
  });
}
