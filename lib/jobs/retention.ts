import { isActive } from "@/lib/access/roles";
import { revokePersonSessions } from "@/lib/auth/session";
import type { PrismaClient } from "@/lib/generated/prisma/client";

const DAY = 86_400_000;
const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY);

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

// Name, EXPA id, role history and handovers stay as the legacy record; anonymous pulse answers stay too.
export async function erasePersonalData(
  tx: Pick<
    PrismaClient,
    "session" | "person" | "personDetails" | "journey" | "meetingInvite" | "hourLog" | "awayPeriod" | "recognition" | "letter" | "checkIn" | "pulseResponder"
  >,
  ids: number[],
  now: Date,
) {
  await tx.session.deleteMany({ where: { personId: { in: ids } } });
  await tx.meetingInvite.deleteMany({ where: { personId: { in: ids } } });
  await tx.hourLog.deleteMany({ where: { personId: { in: ids } } });
  await tx.awayPeriod.deleteMany({ where: { personId: { in: ids } } });
  await tx.recognition.deleteMany({ where: { OR: [{ giverId: { in: ids } }, { receiverId: { in: ids } }] } });
  await tx.letter.deleteMany({ where: { personId: { in: ids } } });
  await tx.checkIn.deleteMany({ where: { personId: { in: ids } } });
  await tx.pulseResponder.deleteMany({ where: { personId: { in: ids } } });
  await tx.journey.deleteMany({ where: { personId: { in: ids } } });
  await tx.journey.updateMany({ where: { buddyId: { in: ids } }, data: { buddyId: null } });
  await tx.personDetails.deleteMany({ where: { personId: { in: ids } } });
  await tx.person.updateMany({ where: { id: { in: ids } }, data: { lastActiveAt: null, optOutOfStatistics: false, purgedAt: now } });
}

// Data is kept until someone asks for it to be deleted. Only the hashed counters behind the application limit expire.
export async function cleanUp(prisma: PrismaClient, now = new Date()) {
  const { count } = await prisma.rateLimit.deleteMany({ where: { windowStart: { lt: ago(now, 1) } } });
  return { rateLimits: count };
}
