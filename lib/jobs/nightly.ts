import { cleanUp, clearEmergencyContacts, purgeApplications, purgeExpired, revokeLeavers } from "@/lib/jobs/retention";
import { syncFromGis } from "@/lib/jobs/sync";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { GisError, type GisClient } from "@/lib/gis/client";
import { log } from "@/lib/log";

// If GIS fails, access is left as it was; retention and clean-up still run.
export async function runNightly(prisma: PrismaClient, gis: Pick<GisClient, "childOffices" | "officePositions">, now = new Date()) {
  const run = await prisma.syncRun.create({ data: { startedAt: now } });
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
  // Stale positions could miss a new role, so this also waits for a good sync.
  const emergencyContacts = synced ? await clearEmergencyContacts(prisma, now) : 0;
  const purged = await purgeExpired(prisma, now);
  const applications = await purgeApplications(prisma, now);
  const cleaned = await cleanUp(prisma, now);
  const counts = { ...synced, full, revoked, emergencyContacts, purged, applications, ...cleaned };

  if (synced) await prisma.syncRun.update({ where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), counts } });
  log.info("nightly.done", { ok: Boolean(synced), ...counts });
  return { ok: Boolean(synced), ...counts };
}
