import { isActive, startOfUtcDay } from "@/lib/access/roles";
import { revokePersonSessions } from "@/lib/auth/session";
import type { PrismaClient } from "@/lib/generated/prisma/client";

const DAY = 86_400_000;
const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY);

export const RETENTION_DAYS = 730;

// Grants come from positions on every request; this also ends the sessions themselves.
export async function revokeLeavers(prisma: PrismaClient, now = new Date()): Promise<number> {
  const live = await prisma.session.findMany({
    where: { revokedAt: null, expiresAt: { gt: now } },
    distinct: ["personId"],
    select: { personId: true, person: { select: { positions: { include: { office: { select: { kind: true } } } } } } },
  });
  const leavers = live
    .filter(({ person }) => !person.positions.some((p) => isActive({ ...p, officeKind: p.office.kind }, now)))
    .map((s) => s.personId);
  return leavers.length ? revokePersonSessions(prisma, leavers, now) : 0;
}

// Name, EXPA id and role history stay as the legacy record.
export async function erasePersonalData(tx: Pick<PrismaClient, "session" | "person" | "personDetails">, ids: number[], now: Date) {
  await tx.session.deleteMany({ where: { personId: { in: ids } } });
  await tx.personDetails.deleteMany({ where: { personId: { in: ids } } });
  await tx.person.updateMany({ where: { id: { in: ids } }, data: { lastActiveAt: null, optOutOfStatistics: false, purgedAt: now } });
}

// An emergency contact is only needed while someone is a member.
export async function clearEmergencyContacts(prisma: PrismaClient, now = new Date()): Promise<number> {
  const { count } = await prisma.personDetails.updateMany({
    where: {
      OR: [{ emergencyName: { not: null } }, { emergencyRelation: { not: null } }, { emergencyPhone: { not: null } }],
      person: { positions: { none: { OR: [{ endsOn: null }, { endsOn: { gte: startOfUtcDay(now) } }] } } },
    },
    data: { emergencyName: null, emergencyRelation: null, emergencyPhone: null },
  });
  return count;
}

// Personal data goes 24 months after the last position ends and the last visit.
export async function purgeExpired(prisma: PrismaClient, now = new Date()): Promise<number> {
  const cutoff = ago(now, RETENTION_DAYS);
  const expired = await prisma.person.findMany({
    where: {
      purgedAt: null,
      positions: { some: {}, none: { OR: [{ endsOn: null }, { endsOn: { gte: cutoff } }] } },
      OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: cutoff } }],
    },
    select: { id: true },
  });
  const ids = expired.map((p) => p.id);
  if (ids.length === 0) return 0;
  await prisma.$transaction((tx) => erasePersonalData(tx, ids, now));
  return ids.length;
}

export async function cleanUp(prisma: PrismaClient, now = new Date()) {
  const [audit, signIns, denied, sessions, rateLimits, syncRuns, requests] = await prisma.$transaction([
    prisma.auditEvent.deleteMany({ where: { at: { lt: ago(now, RETENTION_DAYS) } } }),
    prisma.auditEvent.deleteMany({ where: { action: "auth.sign_in", at: { lt: ago(now, 90) } } }),
    prisma.auditEvent.deleteMany({ where: { action: "auth.denied", at: { lt: ago(now, 30) } } }),
    prisma.session.deleteMany({ where: { expiresAt: { lt: ago(now, 90) } } }),
    prisma.rateLimit.deleteMany({ where: { windowStart: { lt: ago(now, 1) } } }),
    prisma.syncRun.deleteMany({ where: { startedAt: { lt: ago(now, 90) } } }),
    prisma.privacyRequest.deleteMany({ where: { status: { not: "OPEN" }, closedAt: { lt: ago(now, RETENTION_DAYS) } } }),
  ]);
  return {
    auditEvents: audit.count + signIns.count + denied.count,
    sessions: sessions.count,
    rateLimits: rateLimits.count,
    syncRuns: syncRuns.count,
    privacyRequests: requests.count,
  };
}
