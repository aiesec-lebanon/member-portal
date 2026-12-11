import "server-only";

import type { Prisma } from "@/lib/generated/prisma/client";
import { DEFAULT_CRITERIA, DEFAULT_STEPS } from "@/lib/recruitment/defaults";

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
