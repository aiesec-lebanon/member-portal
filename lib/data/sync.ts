import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { runNightlyNow } from "@/lib/jobs/server";
import { syncBlock } from "@/lib/platform/sync";

const HOUR = 60 * 60_000;

export async function listSyncRuns(actor: Actor) {
  authorize(actor, { action: "platform.manage" });
  return db().syncRun.findMany({
    orderBy: { startedAt: "desc" },
    take: 20,
    select: { id: true, startedAt: true, finishedAt: true, status: true, counts: true, errorCode: true, requestedBy: { select: { fullName: true } } },
  });
}

type Runner = (requestedById: number) => Promise<{ ok: boolean }>;

export async function syncNow(actor: Actor, run: Runner = runNightlyNow, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  const recent = await db().syncRun.findMany({
    where: { startedAt: { gt: new Date(now.getTime() - HOUR) } },
    select: { startedAt: true, status: true, requestedById: true },
  });
  const blocked = syncBlock(recent, now);
  if (blocked) return { blocked } as const;
  await recordAudit(db(), { actorPersonId: actor.personId, action: "sync.run" });
  const { ok } = await run(actor.personId);
  return { ok } as const;
}
