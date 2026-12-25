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
    .filter(({ person }) => !person.positions.some((p) => isActive(p, now)))
    .map((s) => s.personId);
  return leavers.length ? revokePersonSessions(prisma, leavers, now) : 0;
}

// Name, EXPA id, role history and handovers stay as the legacy record.
// What they did for others (reviews, check-ins, meetings, events, marks, confirmations, posts) stays without their name.
// Cases involving them stay; concerns they sent stay without their name.
export async function erasePersonalData(
  tx: Pick<
    PrismaClient,
    "session" | "person" | "personDetails" | "journey" | "meetingInvite" | "hourLog" | "awayPeriod" | "recognition" | "letter" | "checkIn" | "pulseResponder" | "pulseAnswer" | "goal" | "review" | "reviewPart" | "learning" | "nextTermPlan" | "policyAcceptance" | "policy" | "case" | "caseEvent" | "journeyTask" | "meeting" | "announcement" | "pulse" | "offer" | "calendarFeed" | "bugReport" | "usageDay" | "tourSeen" | "clickUpUser" | "clickUpAssignee" | "event" | "eventAttendee"
  >,
  ids: number[],
  now: Date,
) {
  await tx.session.deleteMany({ where: { personId: { in: ids } } });
  await tx.calendarFeed.deleteMany({ where: { personId: { in: ids } } });
  await tx.bugReport.deleteMany({ where: { reporterId: { in: ids } } });
  await tx.usageDay.deleteMany({ where: { personId: { in: ids } } });
  await tx.tourSeen.deleteMany({ where: { personId: { in: ids } } });
  await tx.clickUpUser.deleteMany({ where: { personId: { in: ids } } });
  await tx.clickUpAssignee.updateMany({ where: { setById: { in: ids } }, data: { setById: null } });
  await tx.meetingInvite.deleteMany({ where: { personId: { in: ids } } });
  await tx.eventAttendee.deleteMany({ where: { personId: { in: ids } } });
  await tx.hourLog.deleteMany({ where: { personId: { in: ids } } });
  await tx.awayPeriod.deleteMany({ where: { personId: { in: ids } } });
  await tx.recognition.deleteMany({ where: { OR: [{ giverId: { in: ids } }, { receiverId: { in: ids } }] } });
  await tx.letter.deleteMany({ where: { personId: { in: ids } } });
  await tx.checkIn.deleteMany({ where: { personId: { in: ids } } });
  await tx.checkIn.updateMany({ where: { byId: { in: ids } }, data: { byId: null } });
  await tx.meeting.updateMany({ where: { createdById: { in: ids } }, data: { createdById: null } });
  await tx.meetingInvite.updateMany({ where: { markedById: { in: ids } }, data: { markedById: null } });
  await tx.event.updateMany({ where: { createdById: { in: ids } }, data: { createdById: null } });
  await tx.eventAttendee.updateMany({ where: { markedById: { in: ids } }, data: { markedById: null } });
  await tx.hourLog.updateMany({ where: { decidedById: { in: ids } }, data: { decidedById: null } });
  await tx.journeyTask.updateMany({ where: { doneById: { in: ids } }, data: { doneById: null } });
  await tx.announcement.updateMany({ where: { createdById: { in: ids } }, data: { createdById: null } });
  await tx.pulse.updateMany({ where: { createdById: { in: ids } }, data: { createdById: null } });
  await tx.offer.updateMany({ where: { updatedById: { in: ids } }, data: { updatedById: null } });
  await tx.pulseResponder.deleteMany({ where: { personId: { in: ids } } });
  await tx.pulseAnswer.deleteMany({ where: { personId: { in: ids } } });
  await tx.goal.deleteMany({ where: { personId: { in: ids } } });
  await tx.goal.updateMany({ where: { byId: { in: ids } }, data: { byId: null } });
  await tx.review.deleteMany({ where: { personId: { in: ids } } });
  await tx.review.updateMany({ where: { startedById: { in: ids } }, data: { startedById: null } });
  await tx.reviewPart.updateMany({ where: { authorId: { in: ids } }, data: { authorId: null } });
  await tx.learning.deleteMany({ where: { personId: { in: ids } } });
  await tx.nextTermPlan.deleteMany({ where: { personId: { in: ids } } });
  await tx.policyAcceptance.deleteMany({ where: { personId: { in: ids } } });
  await tx.policy.updateMany({ where: { updatedById: { in: ids } }, data: { updatedById: null } });
  await tx.case.updateMany({ where: { reporterId: { in: ids } }, data: { reporterId: null } });
  await tx.case.updateMany({ where: { handlerId: { in: ids } }, data: { handlerId: null } });
  await tx.caseEvent.updateMany({ where: { byId: { in: ids } }, data: { byId: null } });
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
