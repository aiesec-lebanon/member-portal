import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { inScope, type Scope } from "@/lib/access/rights";
import { isActive } from "@/lib/access/roles";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import type { EventInput } from "@/lib/events/inputs";
import { canMarkAt, MARK_UNTIL_DAYS } from "@/lib/events/rules";
import { officeLabel } from "@/lib/format";
import type { EventPart } from "@/lib/generated/prisma/enums";

const DAY = 86_400_000;
const current = (actor: Actor) => (actor.standing === "current" ? actor.rights : undefined);
const creates = (actor: Actor, officeId: number) => can(actor, { action: "event.create", officeId });
const marks = (actor: Actor, officeId: number) => can(actor, { action: "event.mark", officeId });
const markScope = (actor: Actor): Scope => current(actor)?.eventAttendance ?? [];

// Their committees now, the MC, and the committees their rights reach.
function visibleOffices(actor: Actor): Scope {
  const r = current(actor);
  if (!r) return [];
  const scopes = [r.events, r.eventAttendance, r.attendance];
  if (scopes.some((s) => s === "all")) return "all";
  return [...new Set([MC_OFFICE_ID, ...actor.grants.map((g) => g.officeId), ...scopes.flatMap((s) => (s === "all" ? [] : s))])];
}

const seenWhere = (actor: Actor) => {
  const offices = visibleOffices(actor);
  const attended = { attendees: { some: { personId: actor.personId } } };
  return offices === "all" ? {} : { OR: [{ officeId: { in: offices } }, attended] };
};

// Committees for the filter and the host choice, LCs first.
export async function eventOffices(actor: Actor) {
  const offices = visibleOffices(actor);
  const all = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return all
    .filter((o) => inScope(offices, o.id))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o), creates: creates(actor, o.id) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

export async function listEvents(actor: Actor, { past, officeId }: { past: boolean; officeId?: number }, now = new Date()) {
  const events = await db().event.findMany({
    where: { ...seenWhere(actor), endsAt: past ? { lt: now } : { gte: now }, ...(officeId ? { officeId } : {}) },
    select: {
      id: true,
      title: true,
      kind: true,
      startsAt: true,
      endsAt: true,
      place: true,
      cancelledAt: true,
      office: { select: { name: true, kind: true } },
      attendees: { where: { personId: actor.personId }, select: { part: true } },
      _count: { select: { attendees: true } },
    },
    orderBy: { startsAt: past ? "desc" : "asc" },
    take: past ? 50 : 100,
  });
  return events.map(({ office, attendees, _count, ...e }) => ({ ...e, host: officeLabel(office), took: _count.attendees, mine: attendees[0]?.part ?? null }));
}

type Candidate = { id: number; fullName: string; committee: string };

// Current members of the committees the marker's right covers, each once, LCs first.
async function markable(actor: Actor, now: Date): Promise<Candidate[]> {
  const scope = markScope(actor);
  const offices = (await db().office.findMany({ select: { id: true, name: true, kind: true } }))
    .filter((o) => inScope(scope, o.id))
    .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "LC" ? -1 : 1));
  const lists = await Promise.all(offices.map(async (o) => (await currentMembers(o.id, now)).map((m) => ({ id: m.id, fullName: m.fullName, committee: officeLabel(o) }))));
  const seen = new Map<number, Candidate>();
  for (const c of lists.flat()) if (!seen.has(c.id)) seen.set(c.id, c);
  return [...seen.values()];
}

// At their own events markers handle everyone; at an MC event LC markers handle their members and whoever they marked.
function handles(actor: Actor, officeId: number, pool: Set<number>, row: { personId: number; markedById: number | null }) {
  return inScope(markScope(actor), officeId) || pool.has(row.personId) || row.markedById === actor.personId;
}

const editable = (actor: Actor, e: { officeId: number; createdById: number | null; cancelledAt: Date | null }) =>
  !e.cancelledAt && actor.standing === "current" && (e.createdById === actor.personId || creates(actor, e.officeId));

export async function getEvent(actor: Actor, id: string, now = new Date()) {
  const e = await db().event.findUnique({
    where: { id },
    include: {
      office: { select: { name: true, kind: true } },
      createdBy: { select: { fullName: true } },
      attendees: { select: { personId: true, part: true, markedById: true, person: { select: { fullName: true } } }, orderBy: { person: { fullName: "asc" } } },
    },
  });
  if (!e) return null;
  const canEdit = editable(actor, e);
  const canMark = marks(actor, e.officeId);
  const seesList = canEdit || canMark || can(actor, { action: "meet.attendance", officeId: e.officeId });
  const mine = e.attendees.find((a) => a.personId === actor.personId);
  if (!seesList && !mine && !inScope(visibleOffices(actor), e.officeId)) return null;

  const open = canMark && canMarkAt(e, now);
  const pool = open ? await markable(actor, now) : [];
  const poolIds = new Set(pool.map((c) => c.id));
  const committees = seesList ? await committeesOf(e.attendees.map((a) => a.personId), now) : new Map<number, string>();
  return {
    id: e.id,
    officeId: e.officeId,
    host: officeLabel(e.office),
    title: e.title,
    kind: e.kind,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    place: e.place,
    link: e.link,
    about: e.about,
    createdBy: e.createdBy?.fullName ?? null,
    cancelledAt: e.cancelledAt,
    took: e.attendees.length,
    myPart: mine?.part ?? null,
    attendees: seesList
      ? e.attendees.map((a) => ({ personId: a.personId, fullName: a.person.fullName, part: a.part, committee: committees.get(a.personId) ?? null, handled: open && handles(actor, e.officeId, poolIds, a) }))
      : [],
    addable: pool.filter((c) => !e.attendees.some((a) => a.personId === c.id)),
    canEdit,
    canMark,
    markOpen: open,
    seesList,
  };
}

// Where each person holds a position now, their LC before the MC, for the list of who took part.
async function committeesOf(personIds: number[], now: Date): Promise<Map<number, string>> {
  if (personIds.length === 0) return new Map();
  const positions = await db().position.findMany({
    where: { personId: { in: personIds } },
    select: { personId: true, status: true, startsOn: true, endsOn: true, office: { select: { name: true, kind: true } } },
  });
  const out = new Map<number, string>();
  for (const p of positions.filter((p) => isActive(p, now)).sort((a, b) => (a.office.kind === b.office.kind ? 0 : a.office.kind === "LC" ? -1 : 1))) {
    if (!out.has(p.personId)) out.set(p.personId, officeLabel(p.office));
  }
  return out;
}

// The event as a calendar file, for the people who can open it.
export async function eventForCalendar(actor: Actor, id: string) {
  const e = await db().event.findUnique({
    where: { id },
    select: { id: true, officeId: true, title: true, startsAt: true, endsAt: true, place: true, link: true, about: true, cancelledAt: true, createdById: true, attendees: { where: { personId: actor.personId }, select: { personId: true } } },
  });
  if (!e) return null;
  const sees = e.attendees.length > 0 || inScope(visibleOffices(actor), e.officeId) || editable(actor, e) || marks(actor, e.officeId);
  if (!sees) return null;
  return { id: `event-${e.id}`, title: e.title, startsAt: e.startsAt, endsAt: e.endsAt, place: e.place, link: e.link, agenda: e.about, cancelled: Boolean(e.cancelledAt) };
}

export async function createEvent(actor: Actor, input: EventInput): Promise<string> {
  authorize(actor, { action: "event.create", officeId: input.officeId });
  const { officeId, title, kind, startsAt, endsAt, place, link, about } = input;
  const e = await db().event.create({ data: { officeId, title, kind, startsAt, endsAt, place, link, about, createdById: actor.personId }, select: { id: true } });
  return e.id;
}

async function ownEvent(actor: Actor, id: string) {
  const e = await db().event.findUnique({ where: { id }, select: { id: true, officeId: true, createdById: true, startsAt: true, endsAt: true, cancelledAt: true } });
  if (!e || !editable(actor, e)) throw new Forbidden();
  return e;
}

// Moving it to another host needs the right there too.
export async function updateEvent(actor: Actor, id: string, input: EventInput): Promise<void> {
  const e = await ownEvent(actor, id);
  if (input.officeId !== e.officeId) authorize(actor, { action: "event.create", officeId: input.officeId });
  const { officeId, title, kind, startsAt, endsAt, place, link, about } = input;
  await db().event.update({ where: { id }, data: { officeId, title, kind, startsAt, endsAt, place, link, about } });
}

export async function cancelEvent(actor: Actor, id: string, now = new Date()): Promise<void> {
  await ownEvent(actor, id);
  await db().event.update({ where: { id }, data: { cancelledAt: now } });
}

async function markableEvent(actor: Actor, id: string, now: Date) {
  const e = await db().event.findUnique({ where: { id }, select: { id: true, officeId: true, startsAt: true, endsAt: true, cancelledAt: true } });
  if (!e) throw new Forbidden();
  authorize(actor, { action: "event.mark", officeId: e.officeId });
  if (!canMarkAt(e, now)) throw new Forbidden();
  return e;
}

// People already marked keep how they took part.
export async function addAttendees(actor: Actor, id: string, personIds: number[], part: EventPart, now = new Date()): Promise<number> {
  await markableEvent(actor, id, now);
  const pool = new Set((await markable(actor, now)).map((c) => c.id));
  if (personIds.some((p) => !pool.has(p))) throw new Forbidden();
  const { count } = await db().eventAttendee.createMany({
    data: personIds.map((personId) => ({ eventId: id, personId, part, markedById: actor.personId, markedAt: now })),
    skipDuplicates: true,
  });
  return count;
}

// A null part takes the person off the list.
export async function changeAttendees(actor: Actor, id: string, changes: Map<number, EventPart | null>, now = new Date()): Promise<void> {
  const e = await markableEvent(actor, id, now);
  const pool = inScope(markScope(actor), e.officeId) ? new Set<number>() : new Set((await markable(actor, now)).map((c) => c.id));
  await db().$transaction(async (tx) => {
    const rows = await tx.eventAttendee.findMany({ where: { eventId: id, personId: { in: [...changes.keys()] } }, select: { personId: true, part: true, markedById: true } });
    for (const row of rows) {
      if (!handles(actor, e.officeId, pool, row)) throw new Forbidden();
      const part = changes.get(row.personId) ?? null;
      const where = { eventId_personId: { eventId: id, personId: row.personId } };
      if (!part) await tx.eventAttendee.delete({ where });
      else if (part !== row.part) await tx.eventAttendee.update({ where, data: { part, markedById: actor.personId, markedAt: now } });
    }
  });
}

// For Home: the next events, and for markers the ended ones in their committees that nobody has marked.
export async function homeEvents(actor: Actor, now = new Date()) {
  if (actor.standing !== "current") return { next: [], toMark: 0 };
  const scope = markScope(actor);
  const [next, toMark] = await Promise.all([
    db().event.findMany({
      where: { ...seenWhere(actor), cancelledAt: null, endsAt: { gte: now } },
      select: { id: true, title: true, startsAt: true, endsAt: true, place: true, office: { select: { name: true, kind: true } } },
      orderBy: { startsAt: "asc" },
      take: 3,
    }),
    scope === "all" || scope.length > 0
      ? db().event.count({
          where: {
            ...(scope === "all" ? {} : { officeId: { in: scope } }),
            cancelledAt: null,
            endsAt: { lt: now, gte: new Date(now.getTime() - MARK_UNTIL_DAYS * DAY) },
            attendees: { none: {} },
          },
        })
      : 0,
  ]);
  return { next: next.map(({ office, ...e }) => ({ ...e, host: officeLabel(office) })), toMark };
}

// The events someone took part in, for their record. open says whether the viewer can open each one.
export async function eventsOf(viewer: Actor, personId: number) {
  const rows = await db().eventAttendee.findMany({
    where: { personId, event: { cancelledAt: null } },
    select: { part: true, event: { select: { id: true, title: true, kind: true, startsAt: true, endsAt: true, officeId: true, office: { select: { name: true, kind: true } } } } },
    orderBy: { event: { startsAt: "desc" } },
  });
  const offices = visibleOffices(viewer);
  return rows.map(({ part, event: { office, officeId, ...e } }) => ({
    ...e,
    part,
    host: officeLabel(office),
    open: personId === viewer.personId || inScope(offices, officeId) || marks(viewer, officeId),
  }));
}

// For badges and letters: how many events, and those they organised or facilitated.
export async function eventFacts(personId: number) {
  const rows = await db().eventAttendee.findMany({
    where: { personId, event: { cancelledAt: null } },
    select: { part: true, event: { select: { title: true, startsAt: true, endsAt: true, office: { select: { name: true, kind: true } } } } },
    orderBy: { event: { startsAt: "desc" } },
  });
  const led = rows.filter((r) => r.part !== "ATTENDED");
  return {
    total: rows.length,
    led: led.map((r) => ({ title: r.event.title, committee: officeLabel(r.event.office), startsAt: r.event.startsAt, endsAt: r.event.endsAt, part: r.part })),
  };
}
