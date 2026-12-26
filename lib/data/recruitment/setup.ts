import "server-only";

import { type Actor, authorize, Forbidden } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { reorder } from "@/lib/data/content";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { EmailKind } from "@/lib/generated/prisma/enums";
import { DEFAULT_CRITERIA, DEFAULT_STEPS, EMAILS } from "@/lib/recruitment/defaults";

export type Tx = Prisma.TransactionClient;

const SETUP_LOCK = 4242;

// Gives an LC the default steps and criteria the first time it is used. Returns its Applied step.
export async function ensureSetup(tx: Tx, officeId: number): Promise<{ appliedId: string }> {
  // Two applications for a new LC can arrive at once; the lock makes the second one wait.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK}::int, ${officeId}::int)`;
  let applied = await tx.recruitmentStep.findFirst({ where: { officeId, kind: "APPLIED" }, select: { id: true } });
  if (!applied) {
    await tx.recruitmentStep.createMany({ data: DEFAULT_STEPS.map((step, sortOrder) => ({ ...step, officeId, sortOrder })) });
    applied = await tx.recruitmentStep.findFirstOrThrow({ where: { officeId, kind: "APPLIED" }, select: { id: true } });
  }
  if ((await tx.recruitmentCriterion.count({ where: { officeId } })) === 0) {
    await tx.recruitmentCriterion.createMany({ data: DEFAULT_CRITERIA.map((name, sortOrder) => ({ officeId, name, sortOrder })) });
  }
  return { appliedId: applied.id };
}

const MIDDLE = ["TASK", "STEP"] as const;

async function stepOffice(tx: Tx, actor: Actor, stepId: string) {
  const step = await tx.recruitmentStep.findUnique({ where: { id: stepId } });
  if (!step) throw new Forbidden();
  authorize(actor, { action: "recruit.setup", officeId: step.officeId });
  return step;
}

const audit = (tx: Tx, actor: Actor, officeId: number, change: string) =>
  recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.setup", targetType: "office", targetId: officeId, meta: { change } });

export async function getSetup(actor: Actor, officeId: number) {
  authorize(actor, { action: "recruit.setup", officeId });
  await db().$transaction((tx) => ensureSetup(tx, officeId));
  const [office, steps, criteria, saved, inSteps] = await Promise.all([
    db().office.findUniqueOrThrow({ where: { id: officeId }, select: { id: true, name: true, kind: true } }),
    db().recruitmentStep.findMany({ where: { officeId }, orderBy: { sortOrder: "asc" } }),
    db().recruitmentCriterion.findMany({ where: { officeId, removedAt: null }, orderBy: { sortOrder: "asc" } }),
    db().emailTemplate.findMany({ where: { officeId } }),
    db().application.groupBy({ by: ["stepId"], where: { officeId, outcome: null }, _count: true }),
  ]);
  return {
    office: { id: office.id, label: officeLabel(office) },
    steps: steps.map((s) => ({ ...s, applicants: inSteps.find((g) => g.stepId === s.id)?._count ?? 0 })),
    criteria: criteria.map((c) => ({ id: c.id, name: c.name })),
    emails: EMAILS.map((e) => {
      const own = saved.find((s) => s.kind === e.kind);
      return { kind: e.kind, label: e.label, subject: own?.subject ?? e.subject, body: own?.body ?? e.body, edited: Boolean(own) };
    }),
  };
}

// A new step goes just before Decision.
export async function addStep(actor: Actor, officeId: number, name: string): Promise<void> {
  authorize(actor, { action: "recruit.setup", officeId });
  await db().$transaction(async (tx) => {
    await ensureSetup(tx, officeId);
    const decision = await tx.recruitmentStep.findFirstOrThrow({ where: { officeId, kind: "DECISION" } });
    await tx.recruitmentStep.update({ where: { id: decision.id }, data: { sortOrder: decision.sortOrder + 1 } });
    await tx.recruitmentStep.create({ data: { officeId, kind: "STEP", name, sortOrder: decision.sortOrder } });
    await audit(tx, actor, officeId, "step.add");
  });
}

export async function renameStep(actor: Actor, stepId: string, name: string): Promise<void> {
  await db().$transaction(async (tx) => {
    const step = await stepOffice(tx, actor, stepId);
    if (!MIDDLE.includes(step.kind as (typeof MIDDLE)[number])) throw new Forbidden();
    await tx.recruitmentStep.update({ where: { id: stepId }, data: { name } });
    await audit(tx, actor, step.officeId, "step.rename");
  });
}

// Only an empty step can go, so nobody is left in a step that no longer exists.
export async function removeStep(actor: Actor, stepId: string): Promise<boolean> {
  return db().$transaction(async (tx) => {
    const step = await stepOffice(tx, actor, stepId);
    if (step.kind !== "STEP") throw new Forbidden();
    if (await tx.application.count({ where: { stepId } })) return false;
    await tx.recruitmentStep.delete({ where: { id: stepId } });
    await audit(tx, actor, step.officeId, "step.remove");
    return true;
  });
}

// Steps move among the ones between Applied and Decision.
export async function moveStep(actor: Actor, stepId: string, direction: "up" | "down"): Promise<void> {
  await db().$transaction(async (tx) => {
    const step = await stepOffice(tx, actor, stepId);
    const all = await tx.recruitmentStep.findMany({ where: { officeId: step.officeId }, orderBy: { sortOrder: "asc" } });
    const middle = all.filter((s) => s.kind === "TASK" || s.kind === "STEP");
    const ordered = reorder(middle, stepId, direction);
    if (ordered === middle) return;
    for (const [index, s] of [all[0], ...ordered, all[all.length - 1]].entries()) {
      await tx.recruitmentStep.update({ where: { id: s.id }, data: { sortOrder: index } });
    }
    await audit(tx, actor, step.officeId, "step.reorder");
  });
}

export type TaskInput = { enabled: boolean; task: string | null; dueDays: number | null };

export async function saveTask(actor: Actor, officeId: number, input: TaskInput): Promise<boolean> {
  authorize(actor, { action: "recruit.setup", officeId });
  return db().$transaction(async (tx) => {
    await ensureSetup(tx, officeId);
    const task = await tx.recruitmentStep.findFirstOrThrow({ where: { officeId, kind: "TASK" } });
    if (!input.enabled && (await tx.application.count({ where: { stepId: task.id } }))) return false;
    await tx.recruitmentStep.update({ where: { id: task.id }, data: input });
    await audit(tx, actor, officeId, "task.save");
    return true;
  });
}

async function criterionOffice(tx: Tx, actor: Actor, criterionId: string) {
  const criterion = await tx.recruitmentCriterion.findUnique({ where: { id: criterionId } });
  if (!criterion || criterion.removedAt) throw new Forbidden();
  authorize(actor, { action: "recruit.setup", officeId: criterion.officeId });
  return criterion;
}

export async function addCriterion(actor: Actor, officeId: number, name: string): Promise<void> {
  authorize(actor, { action: "recruit.setup", officeId });
  await db().$transaction(async (tx) => {
    await ensureSetup(tx, officeId);
    const last = await tx.recruitmentCriterion.aggregate({ where: { officeId }, _max: { sortOrder: true } });
    await tx.recruitmentCriterion.create({ data: { officeId, name, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(tx, actor, officeId, "criterion.add");
  });
}

export async function renameCriterion(actor: Actor, criterionId: string, name: string): Promise<void> {
  await db().$transaction(async (tx) => {
    const criterion = await criterionOffice(tx, actor, criterionId);
    await tx.recruitmentCriterion.update({ where: { id: criterionId }, data: { name } });
    await audit(tx, actor, criterion.officeId, "criterion.rename");
  });
}

// Scores already given keep their criterion; it just stops appearing on new scorecards.
export async function removeCriterion(actor: Actor, criterionId: string): Promise<void> {
  await db().$transaction(async (tx) => {
    const criterion = await criterionOffice(tx, actor, criterionId);
    if (await tx.interviewScore.count({ where: { criterionId } })) {
      await tx.recruitmentCriterion.update({ where: { id: criterionId }, data: { removedAt: new Date() } });
    } else {
      await tx.recruitmentCriterion.delete({ where: { id: criterionId } });
    }
    await audit(tx, actor, criterion.officeId, "criterion.remove");
  });
}

export async function moveCriterion(actor: Actor, criterionId: string, direction: "up" | "down"): Promise<void> {
  await db().$transaction(async (tx) => {
    const criterion = await criterionOffice(tx, actor, criterionId);
    const list = await tx.recruitmentCriterion.findMany({ where: { officeId: criterion.officeId, removedAt: null }, orderBy: { sortOrder: "asc" } });
    const ordered = reorder(list, criterionId, direction);
    if (ordered === list) return;
    for (const [index, c] of ordered.entries()) await tx.recruitmentCriterion.update({ where: { id: c.id }, data: { sortOrder: index } });
    await audit(tx, actor, criterion.officeId, "criterion.reorder");
  });
}

// Saving the default text again removes the LC's own copy, so later default changes reach it.
export async function saveEmail(actor: Actor, officeId: number, kind: EmailKind, input: { subject: string; body: string }): Promise<void> {
  authorize(actor, { action: "recruit.setup", officeId });
  const fallback = EMAILS.find((e) => e.kind === kind)!;
  await db().$transaction(async (tx) => {
    if (input.subject === fallback.subject && input.body === fallback.body) await tx.emailTemplate.deleteMany({ where: { officeId, kind } });
    else await tx.emailTemplate.upsert({ where: { officeId_kind: { officeId, kind } }, create: { officeId, kind, ...input }, update: input });
    await audit(tx, actor, officeId, "email.save");
  });
}
