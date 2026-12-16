import { syncClickUp } from "@/lib/jobs/clickup";
import { openJourneys } from "@/lib/jobs/journeys";
import { cleanUp, revokeLeavers } from "@/lib/jobs/retention";
import { syncFromGis } from "@/lib/jobs/sync";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { GisError, type GisClient } from "@/lib/gis/client";
import { log } from "@/lib/log";

// If GIS fails, access is left as it was; clean-up still runs.
// requestedById: who pressed Sync now; the schedule leaves it out.
export async function runNightly(prisma: PrismaClient, gis: Pick<GisClient, "childOffices" | "officePositions">, now = new Date(), requestedById?: number) {
  const run = await prisma.syncRun.create({ data: { startedAt: now, requestedById } });
  const full = (await prisma.syncRun.count({ where: { status: "SUCCEEDED" } })) === 0;

  let synced: Awaited<ReturnType<typeof syncFromGis>> | null = null;
  try {
    synced = await syncFromGis(prisma, gis, { full, now });
  } catch (error) {
    log.error("nightly.sync_failed", { error });
    await prisma.syncRun.update({
      where: { id: run.id },
      data: { status: "FAILED", finishedAt: new Date(), errorCode: error instanceof GisError ? error.operation : "unexpected" },
    });
  }

  const revoked = synced ? await revokeLeavers(prisma, now) : 0;
  const journeys = synced ? await openJourneys(prisma, now) : null;
  const clickup = await syncClickUp(prisma, now).catch((error) => {
    log.error("nightly.clickup_failed", { error });
    return null;
  });
  const cleaned = await cleanUp(prisma, now);
  const counts = { ...synced, full, revoked, ...journeys, ...cleaned, ...(clickup?.lists ? { clickupTasks: clickup.tasks, clickupFailed: clickup.failed } : {}) };

  if (synced) await prisma.syncRun.update({ where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), counts } });
  log.info("nightly.done", { ok: Boolean(synced), ...counts });
  return { ok: Boolean(synced), ...counts };
}
