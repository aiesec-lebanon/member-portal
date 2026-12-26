import "server-only";

import { type Actor, authorize, can } from "@/lib/access/policy";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import { driftReasons } from "@/lib/engagement/drift";
import { officeLabel } from "@/lib/format";

const leads = (actor: Actor, officeId: number) => can(actor, { action: "checkin.manage", officeId });

// Committees whose members the actor checks in with. LCs first.
export async function checkInOffices(actor: Actor) {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => leads(actor, o.id))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

// Current members who seem to drift, with why, and the committee's recent check-ins.
export async function driftList(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "checkin.manage", officeId });
  const members = (await currentMembers(officeId, now)).filter((m) => m.id !== actor.personId);
  const ids = members.map((m) => m.id);
  const [invites, people, checkIns, recent] = await Promise.all([
    db().meetingInvite.findMany({
      where: { personId: { in: ids }, mark: { not: null }, meeting: { officeId, cancelledAt: null, endsAt: { lt: now } } },
      select: { personId: true, mark: true },
      orderBy: { meeting: { startsAt: "desc" } },
    }),
    db().person.findMany({ where: { id: { in: ids } }, select: { id: true, lastActiveAt: true } }),
    db().checkIn.groupBy({ by: ["personId"], where: { personId: { in: ids }, officeId }, _max: { createdAt: true } }),
    db().checkIn.findMany({
      where: { officeId },
      select: { id: true, note: true, createdAt: true, person: { select: { id: true, fullName: true } }, by: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const flagged = members
    .map((m) => {
      const reasons = driftReasons(
        {
          marks: invites.filter((i) => i.personId === m.id).map((i) => i.mark!),
          lastActiveAt: people.find((p) => p.id === m.id)?.lastActiveAt ?? null,
          since: m.since ?? now,
          lastCheckIn: checkIns.find((c) => c.personId === m.id)?._max.createdAt ?? null,
        },
        now,
      );
      return { id: m.id, fullName: m.fullName, functions: m.functions, reasons };
    })
    .filter((m) => m.reasons.length);
  return {
    flagged,
    recent: recent.map((c) => ({ id: c.id, note: c.note, createdAt: c.createdAt, personId: c.person.id, fullName: c.person.fullName, by: c.by?.fullName ?? null })),
  };
}

// A person's check-ins in committees the viewer checks in with, and those where they can log one now.
export async function personCheckIns(viewer: Actor, personId: number, now = new Date()) {
  const offices = await checkInOffices(viewer);
  if (!offices.length || personId === viewer.personId) return null;
  const positions = await db().position.findMany({ where: { personId }, select: { officeId: true } });
  const theirs = new Set(positions.map((p) => p.officeId));
  const shared = offices.filter((o) => theirs.has(o.id));
  if (!shared.length) return null;
  const current = await Promise.all(shared.map(async (o) => ((await currentMembers(o.id, now)).some((m) => m.id === personId) ? o : null)));
  const rows = await db().checkIn.findMany({
    where: { personId, officeId: { in: shared.map((o) => o.id) } },
    select: { id: true, note: true, createdAt: true, by: { select: { fullName: true } } },
    orderBy: { createdAt: "desc" },
  });
  return {
    canLog: current.filter((o) => o !== null),
    notes: rows.map((r) => ({ id: r.id, note: r.note, createdAt: r.createdAt, by: r.by?.fullName ?? null })),
  };
}

export async function logCheckIn(actor: Actor, personId: number, officeId: number, note: string, now = new Date()) {
  authorize(actor, { action: "checkin.manage", officeId });
  if (personId === actor.personId || !(await currentMembers(officeId, now)).some((m) => m.id === personId)) throw new Error("Not a current member");
  await db().checkIn.create({ data: { personId, officeId, byId: actor.personId, note } });
}
