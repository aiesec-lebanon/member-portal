import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, can, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { termOf } from "@/lib/format";
import type { HourCategory } from "@/lib/generated/prisma/enums";
import { attendanceRate, attended, meetingHours, termBounds } from "@/lib/meetings/rules";

export type HoursInput = { workedOn: string; hours: number; what: string; category: HourCategory };

const round = (hours: number) => Math.round(hours * 10) / 10;

// Meetings attended count their length; logged hours count once a leader confirms them.
export async function hoursSummary(personId: number, term: string, now = new Date()) {
  const bounds = termBounds(term);
  if (!bounds) return null;
  const [invites, logs] = await Promise.all([
    db().meetingInvite.findMany({
      where: { personId, meeting: { cancelledAt: null, startsAt: { gte: bounds.from, lt: bounds.to } } },
      select: { mark: true, meeting: { select: { id: true, title: true, startsAt: true, endsAt: true } } },
      orderBy: { meeting: { startsAt: "desc" } },
    }),
    db().hourLog.findMany({
      where: { personId, workedOn: { gte: new Date(`20${term.slice(0, 2)}-07-01`), lt: new Date(`20${term.slice(3)}-07-01`) } },
      include: { decidedBy: { select: { fullName: true } } },
      orderBy: [{ workedOn: "desc" }, { createdAt: "desc" }],
    }),
  ]);
  const meetingTotal = invites.filter((i) => attended(i.mark)).reduce((sum, i) => sum + meetingHours(i.meeting.startsAt, i.meeting.endsAt), 0);
  const confirmed = logs.filter((l) => l.status === "CONFIRMED").reduce((sum, l) => sum + l.minutes / 60, 0);
  const pending = logs.filter((l) => l.status === "PENDING").reduce((sum, l) => sum + l.minutes / 60, 0);
  return {
    term,
    total: round(meetingTotal + confirmed),
    fromMeetings: round(meetingTotal),
    confirmed: round(confirmed),
    pending: round(pending),
    rate: attendanceRate(invites.filter((i) => i.meeting.startsAt <= now).map((i) => i.mark)),
    meetings: invites.map((i) => ({ ...i.meeting, mark: i.mark, hours: attended(i.mark) ? meetingHours(i.meeting.startsAt, i.meeting.endsAt) : 0 })),
    logs: logs.map((l) => ({
      id: l.id,
      workedOn: l.workedOn,
      hours: l.minutes / 60,
      what: l.what,
      category: l.category,
      status: l.status,
      note: l.note,
      decidedBy: l.decidedBy?.fullName ?? null,
    })),
  };
}

// Every term together, for badges and membership letters.
export async function lifetimeHours(personId: number) {
  const [invites, logged] = await Promise.all([
    db().meetingInvite.findMany({
      where: { personId, mark: { in: ["PRESENT", "LATE"] }, meeting: { cancelledAt: null } },
      select: { meeting: { select: { startsAt: true, endsAt: true } } },
    }),
    db().hourLog.aggregate({ where: { personId, status: "CONFIRMED" }, _sum: { minutes: true } }),
  ]);
  const inMeetings = invites.reduce((sum, i) => sum + meetingHours(i.meeting.startsAt, i.meeting.endsAt), 0);
  return { meetings: invites.length, hours: round(inMeetings + (logged._sum.minutes ?? 0) / 60) };
}

export async function myHours(actor: Actor, now = new Date()) {
  return hoursSummary(actor.personId, termOf(now), now);
}

// Logged against the member's position now: an LC role before an MC one.
export async function logHours(actor: Actor, input: HoursInput): Promise<void> {
  if (actor.standing !== "current") throw new Forbidden();
  const grant = actor.grants.find((g) => g.officeId !== MC_OFFICE_ID) ?? actor.grants[0];
  if (!grant) throw new Forbidden();
  await db().hourLog.create({
    data: {
      personId: actor.personId,
      officeId: grant.officeId,
      function: grant.function,
      workedOn: new Date(input.workedOn),
      minutes: Math.round(input.hours * 60),
      what: input.what,
      category: input.category,
    },
  });
}

export async function deleteHours(actor: Actor, id: string): Promise<void> {
  const { count } = await db().hourLog.deleteMany({ where: { id, personId: actor.personId, status: "PENDING" } });
  if (count === 0) throw new Forbidden();
}

// Hours waiting for this leader: their team, their function, or the whole committee for presidents and people leads.
export async function hoursToConfirm(actor: Actor) {
  if (actor.standing !== "current") return [];
  const pending = await db().hourLog.findMany({
    where: { status: "PENDING", personId: { not: actor.personId } },
    include: { person: { select: { fullName: true } } },
    orderBy: { createdAt: "asc" },
  });
  return pending
    .filter((l) => can(actor, { action: "hours.confirm", officeId: l.officeId, function: l.function }))
    .map((l) => ({ id: l.id, fullName: l.person.fullName, workedOn: l.workedOn, hours: l.minutes / 60, what: l.what, category: l.category }));
}

export async function decideHours(actor: Actor, id: string, confirm: boolean, note: string | null, now = new Date()): Promise<void> {
  const log = await db().hourLog.findUnique({ where: { id }, select: { personId: true, officeId: true, function: true, status: true } });
  if (!log || log.status !== "PENDING" || log.personId === actor.personId) throw new Forbidden();
  if (!can(actor, { action: "hours.confirm", officeId: log.officeId, function: log.function })) throw new Forbidden();
  await db().hourLog.update({
    where: { id },
    data: { status: confirm ? "CONFIRMED" : "DECLINED", decidedById: actor.personId, decidedAt: now, note: confirm ? null : note },
  });
}
