import "server-only";

import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { isActive, ruleMatches } from "@/lib/access/roles";
import { db } from "@/lib/db";
import { beirutDay, officeLabel } from "@/lib/format";
import type { AttendanceMark, Audience } from "@/lib/generated/prisma/enums";
import type { MeetingInput } from "@/lib/meetings/inputs";
import { canMarkAt } from "@/lib/meetings/rules";

const LEADER_TIERS = new Set(["TEAM_LEADER", "LCVP", "LCP", "MCVP"]);
const norm = (value: string | null) => (value ?? "").trim().toLowerCase();

const runs = (actor: Actor, officeId: number) => can(actor, { action: "meet.run", officeId });
const oversees = (actor: Actor, officeId: number) => can(actor, { action: "meet.attendance", officeId });

// Committees where the actor holds a position now, plus those their rights reach. LCs first.
export async function meetingOffices(actor: Actor) {
  const mine = new Set(actor.standing === "current" ? actor.grants.map((g) => g.officeId) : []);
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => mine.has(o.id) || runs(actor, o.id) || oversees(actor, o.id))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o), runs: runs(actor, o.id), oversees: oversees(actor, o.id) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

// People who hold a position in the committee now, with whether they lead and their functions.
async function currentMembers(officeId: number, now: Date) {
  const [positions, rules] = await Promise.all([
    db().position.findMany({
      where: { officeId, person: { purgedAt: null } },
      include: { office: { select: { kind: true } }, person: { select: { fullName: true } } },
    }),
    db().roleRule.findMany({ where: { active: true } }),
  ]);
  const members = new Map<number, { id: number; fullName: string; functions: string[]; leads: boolean }>();
  for (const p of positions) {
    const position = { ...p, officeKind: p.office.kind };
    if (!isActive(position, now)) continue;
    const m = members.get(p.personId) ?? { id: p.personId, fullName: p.person.fullName, functions: [], leads: false };
    if (p.function) m.functions.push(p.function);
    m.leads ||= rules.some((r) => LEADER_TIERS.has(r.tier) && ruleMatches(r, position));
    members.set(p.personId, m);
  }
  return [...members.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
}

function expected(members: Awaited<ReturnType<typeof currentMembers>>, audience: Audience, team: string | null) {
  if (audience === "LEADERS") return members.filter((m) => m.leads);
  if (audience === "TEAM") return members.filter((m) => m.functions.some((f) => norm(f) === norm(team)));
  return members;
}

// The functions with someone in them now, for the "One team" choice.
export async function committeeTeams(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "meet.run", officeId });
  const members = await currentMembers(officeId, now);
  return [...new Set(members.flatMap((m) => m.functions))].sort((a, b) => a.localeCompare(b));
}

export async function listMeetings(actor: Actor, officeId: number, past: boolean, now = new Date()) {
  const all = runs(actor, officeId) || oversees(actor, officeId);
  if (!all && !actor.grants.some((g) => g.officeId === officeId)) throw new Forbidden();
  const meetings = await db().meeting.findMany({
    where: {
      officeId,
      endsAt: past ? { lt: now } : { gte: now },
      ...(all ? {} : { invites: { some: { personId: actor.personId } } }),
    },
    select: {
      id: true,
      title: true,
      kind: true,
      startsAt: true,
      endsAt: true,
      place: true,
      audience: true,
      team: true,
      cancelledAt: true,
      invites: { select: { personId: true, mark: true } },
    },
    orderBy: { startsAt: past ? "desc" : "asc" },
    take: past ? 50 : undefined,
  });
  return meetings.map(({ invites, ...m }) => {
    const mine = invites.find((i) => i.personId === actor.personId);
    return {
      ...m,
      expected: invites.length,
      marked: invites.filter((i) => i.mark).length,
      present: invites.filter((i) => i.mark === "PRESENT" || i.mark === "LATE").length,
      mine: mine ? (mine.mark ?? ("expected" as const)) : null,
    };
  });
}

// Who is away in the next 30 days, for the people who plan meetings.
export async function awaySoon(actor: Actor, officeId: number, now = new Date()) {
  if (!runs(actor, officeId) && !oversees(actor, officeId)) return [];
  const today = beirutDay(now);
  const members = await currentMembers(officeId, now);
  const away = await db().awayPeriod.findMany({
    where: { personId: { in: members.map((m) => m.id) }, endsOn: { gte: today }, startsOn: { lte: new Date(today.getTime() + 30 * 86_400_000) } },
    select: { id: true, startsOn: true, endsOn: true, reason: true, note: true, person: { select: { fullName: true } } },
    orderBy: { startsOn: "asc" },
  });
  return away.map((a) => ({ ...a, fullName: a.person.fullName }));
}

export async function getMeeting(actor: Actor, id: string, now = new Date()) {
  const m = await db().meeting.findUnique({
    where: { id },
    include: {
      office: { select: { name: true, kind: true } },
      createdBy: { select: { fullName: true } },
      invites: { include: { person: { select: { fullName: true } } }, orderBy: { person: { fullName: "asc" } } },
    },
  });
  if (!m) return null;
  const run = runs(actor, m.officeId);
  const all = run || oversees(actor, m.officeId);
  const mine = m.invites.find((i) => i.personId === actor.personId);
  if (!all && !mine) return null;

  const day = beirutDay(m.startsAt);
  const away = all
    ? await db().awayPeriod.findMany({
        where: { personId: { in: m.invites.map((i) => i.personId) }, startsOn: { lte: day }, endsOn: { gte: day } },
        select: { personId: true, reason: true },
      })
    : [];
  const members = run && !m.cancelledAt ? await currentMembers(m.officeId, now) : [];
  return {
    id: m.id,
    officeId: m.officeId,
    office: officeLabel(m.office),
    title: m.title,
    kind: m.kind,
    audience: m.audience,
    team: m.team,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
    place: m.place,
    link: m.link,
    agenda: m.agenda,
    createdBy: m.createdBy?.fullName ?? null,
    cancelledAt: m.cancelledAt,
    myMark: mine ? (mine.mark ?? null) : undefined,
    invites: all ? m.invites.map((i) => ({ personId: i.personId, fullName: i.person.fullName, mark: i.mark, away: away.find((a) => a.personId === i.personId)?.reason ?? null })) : [],
    addable: members.filter((p) => !m.invites.some((i) => i.personId === p.id)).map((p) => ({ id: p.id, fullName: p.fullName })),
    canEdit: run && !m.cancelledAt,
    canPlan: run,
    canMark: run && canMarkAt(m, now),
    seesAll: all,
  };
}

export async function createMeeting(actor: Actor, officeId: number, input: MeetingInput, now = new Date()): Promise<string> {
  authorize(actor, { action: "meet.run", officeId });
  const people = expected(await currentMembers(officeId, now), input.audience, input.team);
  const meeting = await db().meeting.create({
    data: { ...input, officeId, createdById: actor.personId, invites: { create: people.map((p) => ({ personId: p.id })) } },
    select: { id: true },
  });
  return meeting.id;
}

async function ownMeeting(actor: Actor, id: string) {
  const m = await db().meeting.findUnique({ where: { id }, select: { officeId: true, startsAt: true, cancelledAt: true } });
  if (!m) throw new Forbidden();
  authorize(actor, { action: "meet.run", officeId: m.officeId });
  return m;
}

// Who is expected stays as planned; add or remove people on the meeting's page.
export async function updateMeeting(actor: Actor, id: string, input: MeetingInput): Promise<void> {
  const m = await ownMeeting(actor, id);
  if (m.cancelledAt) throw new Forbidden();
  const { title, kind, startsAt, endsAt, place, link, agenda } = input;
  await db().meeting.update({ where: { id }, data: { title, kind, startsAt, endsAt, place, link, agenda } });
}

export async function cancelMeeting(actor: Actor, id: string, now = new Date()): Promise<void> {
  await ownMeeting(actor, id);
  await db().meeting.update({ where: { id }, data: { cancelledAt: now } });
}

export async function markAttendance(actor: Actor, id: string, marks: Map<number, AttendanceMark | null>, now = new Date()): Promise<void> {
  const m = await ownMeeting(actor, id);
  if (!canMarkAt(m, now)) throw new Forbidden();
  await db().$transaction(async (tx) => {
    const invites = await tx.meetingInvite.findMany({ where: { meetingId: id }, select: { personId: true, mark: true } });
    for (const invite of invites) {
      if (!marks.has(invite.personId)) continue;
      const mark = marks.get(invite.personId) ?? null;
      if (mark === invite.mark) continue;
      await tx.meetingInvite.update({
        where: { meetingId_personId: { meetingId: id, personId: invite.personId } },
        data: mark ? { mark, markedById: actor.personId, markedAt: now } : { mark: null, markedById: null, markedAt: null },
      });
    }
  });
}

export async function addInvite(actor: Actor, id: string, personId: number, now = new Date()): Promise<void> {
  const m = await ownMeeting(actor, id);
  if (m.cancelledAt || !(await currentMembers(m.officeId, now)).some((p) => p.id === personId)) throw new Forbidden();
  await db().meetingInvite.upsert({ where: { meetingId_personId: { meetingId: id, personId } }, create: { meetingId: id, personId }, update: {} });
}

// Someone already marked stays, so the record matches what happened.
export async function removeInvite(actor: Actor, id: string, personId: number): Promise<void> {
  await ownMeeting(actor, id);
  await db().meetingInvite.deleteMany({ where: { meetingId: id, personId, mark: null } });
}

// For Home: the next meeting the actor is expected at.
export async function nextMeeting(actor: Actor, now = new Date()) {
  return db().meeting.findFirst({
    where: { cancelledAt: null, endsAt: { gte: now }, invites: { some: { personId: actor.personId } } },
    select: { id: true, title: true, startsAt: true, endsAt: true, place: true, link: true, office: { select: { name: true, kind: true } } },
    orderBy: { startsAt: "asc" },
  });
}

// The meeting as a calendar file, for the people who can open it.
export async function meetingForCalendar(actor: Actor, id: string) {
  const m = await getMeeting(actor, id);
  if (!m) return null;
  return { id: m.id, title: m.title, startsAt: m.startsAt, endsAt: m.endsAt, place: m.place, link: m.link, agenda: m.agenda, cancelled: Boolean(m.cancelledAt) };
}
