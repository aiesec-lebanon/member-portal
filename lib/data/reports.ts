import "server-only";

import { type Actor, authorize, can } from "@/lib/access/policy";
import { ruleMatches } from "@/lib/access/roles";
import {
  engagementFigures,
  growthFigures,
  lastTerms,
  meetingFigures,
  members,
  onboardingFigures,
  peopleFigures,
  previousTerm,
  recruitmentFigures,
  type Spell,
  termWindow,
  type Window,
  within,
  withinDays,
} from "@/lib/analytics/figures";
import { type Metric, METRICS, met, type Targets, targetsSchema } from "@/lib/analytics/targets";
import { LEADER_TIERS } from "@/lib/data/members";
import { db } from "@/lib/db";
import { officeLabel, termOf } from "@/lib/format";
import { nextTerm } from "@/lib/growth/rules";
import { attended, meetingHours } from "@/lib/meetings/rules";

const counted = { optOutOfStatistics: false };

const yearBefore = (date: Date) => {
  const d = new Date(date);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d;
};

// Committees whose reports the actor sees, or whose targets they set: LCs by name, then the MC.
export async function reportOffices(actor: Actor, action: "report.see" | "report.targets" = "report.see") {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => can(actor, { action, officeId: o.id }))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

export const seesEveryCommittee = (actor: Actor) => can(actor, { action: "report.see", officeId: null });

// Terms with figures so far, newest first.
export function reportTerms(now: Date, count = 4) {
  return lastTerms(termOf(now), count).reverse();
}

// Every role held in AIESEC in Lebanon. People who opted out of statistics in EXPA are kept apart.
async function allSpells() {
  const [positions, rules] = await Promise.all([
    db().position.findMany({
      select: {
        personId: true,
        officeId: true,
        title: true,
        roleName: true,
        function: true,
        status: true,
        startsOn: true,
        endsOn: true,
        office: { select: { kind: true } },
        person: { select: { optOutOfStatistics: true } },
      },
    }),
    db().roleRule.findMany({ where: { active: true } }),
  ]);
  const spells: Spell[] = [];
  const optedOut: Spell[] = [];
  for (const p of positions) {
    const position = { ...p, officeKind: p.office.kind };
    const leader = rules.some((r) => LEADER_TIERS.has(r.tier) && ruleMatches(r, position));
    (p.person.optOutOfStatistics ? optedOut : spells).push({ personId: p.personId, officeId: p.officeId, startsOn: p.startsOn, endsOn: p.endsOn, leader });
  }
  return { spells, optedOut };
}
type Spells = Awaited<ReturnType<typeof allSpells>>;

const inOffices = (officeIds: number[] | null) => (officeIds === null ? {} : { officeId: { in: officeIds } });
const moments = (w: Window) => ({ gte: w.from, lt: w.until });
const days = (w: Window) => ({ gte: w.firstDay, lt: w.endDay });

// Every figure for some committees (all of them for null) in one term.
async function figuresFor(officeIds: number[] | null, term: string, w: Window, base: Spells) {
  const previous = termWindow(previousTerm(term), w.until);
  const memberIds = members(base.spells, officeIds, w);
  const ids = [...memberIds];
  const office = inOffices(officeIds);
  const [applications, newcomers, leavers, surveys, meetings, logged, recognitions, checkIns, pulse, goals, reviews, learning, plans] = await Promise.all([
    db().application.findMany({
      where: { ...office, submittedAt: moments(w) },
      select: { submittedAt: true, outcome: true, moves: { where: { outcome: { not: null } }, select: { at: true }, orderBy: { at: "asc" }, take: 1 } },
    }),
    db().journey.findMany({ where: { ...office, kind: "ONBOARDING", startsOn: days(w), person: counted }, select: { tasks: { select: { doneAt: true } } } }),
    db().journey.count({ where: { ...office, kind: "OFFBOARDING", startsOn: days(w), person: counted } }),
    db().exitSurvey.findMany({ where: { savedAt: moments(w), journey: { ...office, person: counted } }, select: { reason: true, recommend: true } }),
    db().meeting.findMany({
      where: { ...office, cancelledAt: null, startsAt: moments(w) },
      select: { kind: true, startsAt: true, endsAt: true, invites: { where: { person: counted }, select: { mark: true } } },
    }),
    db().hourLog.aggregate({ _sum: { minutes: true }, where: { ...office, status: "CONFIRMED", workedOn: days(w), person: counted } }),
    db().recognition.findMany({ where: { ...office, createdAt: moments(w), giver: counted, receiver: counted }, select: { value: true } }),
    db().checkIn.count({ where: { ...office, createdAt: moments(w), person: counted } }),
    db().pulseAnswer.findMany({ where: { pulse: { ...office, opensAt: moments(w) }, OR: [{ personId: null }, { person: counted }] }, select: { score: true } }),
    db().goal.findMany({ where: { term, personId: { in: ids } }, select: { personId: true, status: true } }),
    db().review.findMany({ where: { ...office, term, personId: { in: ids } }, select: { personId: true, discussedAt: true } }),
    db().learning.findMany({ where: { personId: { in: ids }, on: days(w) }, select: { kind: true } }),
    db().nextTermPlan.count({ where: { term: nextTerm(term), personId: { in: ids } } }),
  ]);
  const people = peopleFigures(base.spells, officeIds, w, previous);
  return {
    people,
    optedOut: members(base.optedOut, officeIds, w).size,
    recruitment: recruitmentFigures(applications.map((a) => ({ submittedAt: a.submittedAt, outcome: a.outcome, decidedAt: a.moves[0]?.at ?? null }))),
    onboarding: onboardingFigures(
      newcomers.map((j) => j.tasks.map((t) => t.doneAt !== null)),
      leavers,
      surveys,
    ),
    meetings: meetingFigures(
      meetings.map((m) => ({ kind: m.kind, startsAt: m.startsAt, endsAt: m.endsAt, marks: m.invites.map((i) => i.mark) })),
      (logged._sum.minutes ?? 0) / 60,
      people.members,
    ),
    engagement: engagementFigures(
      recognitions.map((r) => r.value),
      checkIns,
      pulse.map((a) => a.score),
    ),
    growth: growthFigures({ goals, reviews: reviews.map((r) => ({ personId: r.personId, discussed: r.discussedAt !== null })), learning: learning.map((l) => l.kind), plans }, memberIds),
  };
}
type Figures = Awaited<ReturnType<typeof figuresFor>>;

function headlineOf(f: Figures): Record<Metric, number | null> {
  return {
    members: f.people.members,
    joined: f.people.joined,
    stayed: f.people.stayed.percent,
    attendance: f.meetings.attendance.percent,
    hours_per_member: f.meetings.perMember,
    reviews: f.growth.reviewed.percent,
  };
}

async function targetsOf(officeId: number, term: string): Promise<Targets> {
  const rows = await db().reportTarget.findMany({ where: { officeId, term } });
  return Object.fromEntries(rows.map((r) => [r.metric, r.value]));
}

// One committee's term, with last term and the targets beside each headline figure.
// While the term runs, last term counts up to the same date.
export async function committeeReport(actor: Actor, officeId: number, term: string, now = new Date()) {
  authorize(actor, { action: "report.see", officeId });
  const w = termWindow(term, now);
  const office = await db().office.findUnique({ where: { id: officeId }, select: { id: true, name: true, kind: true } });
  if (!w || !office) return null;
  const ongoing = w.until.getTime() === now.getTime();
  const before = termWindow(previousTerm(term), ongoing ? yearBefore(now) : now)!;
  const base = await allSpells();
  const [figures, last, targets] = await Promise.all([figuresFor([officeId], term, w, base), figuresFor([officeId], previousTerm(term), before, base), targetsOf(officeId, term)]);
  const [current, previous] = [headlineOf(figures), headlineOf(last)];
  return {
    office: { id: office.id, kind: office.kind, label: officeLabel(office) },
    term,
    previousTerm: previousTerm(term),
    ongoing,
    figures,
    last,
    headline: METRICS.map((m) => ({ ...m, value: current[m.key], before: previous[m.key], target: targets[m.key], met: met(current[m.key], targets[m.key]) })),
    canSetTargets: can(actor, { action: "report.targets", officeId }) && editableTerms(now).includes(term),
  };
}

// Members, stayed, attendance and hours per member for up to the last four terms, from the first with members.
export async function committeeTrend(actor: Actor, officeId: number, term: string, now = new Date()) {
  authorize(actor, { action: "report.see", officeId });
  const windows = lastTerms(term, 4)
    .map((t) => ({ term: t, w: termWindow(t, now) }))
    .filter((x): x is { term: string; w: Window } => x.w !== null);
  if (windows.length === 0) return [];
  const [first, last] = [windows[0].w, windows.at(-1)!.w];
  const [base, meetings, logs] = await Promise.all([
    allSpells(),
    db().meeting.findMany({
      where: { officeId, cancelledAt: null, startsAt: { gte: first.from, lt: last.until } },
      select: { startsAt: true, endsAt: true, invites: { where: { person: counted }, select: { mark: true } } },
    }),
    db().hourLog.findMany({ where: { officeId, status: "CONFIRMED", workedOn: { gte: first.firstDay, lt: last.endDay }, person: counted }, select: { workedOn: true, minutes: true } }),
  ]);
  const trend = windows.map(({ term: t, w }) => {
    const people = peopleFigures(base.spells, [officeId], w, termWindow(previousTerm(t), now));
    const held = meetings.filter((m) => within(m.startsAt, w));
    const marks = held.flatMap((m) => m.invites.map((i) => i.mark)).filter((m) => m !== null && m !== "EXCUSED");
    const hours = held.reduce((sum, m) => sum + m.invites.filter((i) => attended(i.mark)).length * meetingHours(m.startsAt, m.endsAt), 0) + logs.filter((l) => withinDays(l.workedOn, w)).reduce((sum, l) => sum + l.minutes / 60, 0);
    return {
      term: t,
      members: people.members,
      stayed: people.stayed.percent,
      attendance: marks.length === 0 ? null : Math.round((marks.filter(attended).length / marks.length) * 100),
      perMember: people.members === 0 ? null : Math.round((hours / people.members) * 10) / 10,
    };
  });
  const from = trend.findIndex((t) => t.members > 0);
  return from === -1 ? [] : trend.slice(from);
}

// One row per LC and a total, for people who see every committee.
export async function lcsTable(actor: Actor, term: string, now = new Date()) {
  authorize(actor, { action: "report.see", officeId: null });
  const w = termWindow(term, now);
  if (!w) return null;
  const lcs = (await db().office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true } })).map((o) => ({ id: o.id, label: officeLabel(o) })).sort((a, b) => a.label.localeCompare(b.label));
  const ids = lcs.map((l) => l.id);
  const [base, meetings, logs, applications, reviews] = await Promise.all([
    allSpells(),
    db().meeting.findMany({
      where: { officeId: { in: ids }, cancelledAt: null, startsAt: moments(w) },
      select: { officeId: true, startsAt: true, endsAt: true, invites: { where: { person: counted }, select: { mark: true } } },
    }),
    db().hourLog.groupBy({ by: ["officeId"], _sum: { minutes: true }, where: { officeId: { in: ids }, status: "CONFIRMED", workedOn: days(w), person: counted } }),
    db().application.groupBy({ by: ["officeId"], _count: true, where: { officeId: { in: ids }, submittedAt: moments(w) } }),
    db().review.findMany({ where: { officeId: { in: ids }, term, discussedAt: { not: null } }, select: { personId: true, officeId: true } }),
  ]);
  const previous = termWindow(previousTerm(term), now);
  const row = (officeIds: number[]) => {
    const people = peopleFigures(base.spells, officeIds, w, previous);
    const memberIds = members(base.spells, officeIds, w);
    const held = meetings.filter((m) => officeIds.includes(m.officeId));
    const figures = meetingFigures(
      held.map((m) => ({ kind: "OTHER" as const, startsAt: m.startsAt, endsAt: m.endsAt, marks: m.invites.map((i) => i.mark) })),
      logs.filter((l) => officeIds.includes(l.officeId)).reduce((sum, l) => sum + (l._sum.minutes ?? 0) / 60, 0),
      people.members,
    );
    const reviewed = new Set(reviews.filter((r) => officeIds.includes(r.officeId) && memberIds.has(r.personId)).map((r) => r.personId)).size;
    return {
      members: people.members,
      joined: people.joined,
      left: people.left,
      stayed: people.stayed.percent,
      attendance: figures.attendance.percent,
      perMember: figures.perMember,
      applications: applications.filter((a) => a.officeId !== null && officeIds.includes(a.officeId)).reduce((sum, a) => sum + a._count, 0),
      reviewed: people.members === 0 ? null : Math.round((reviewed / people.members) * 100),
    };
  };
  return { term, rows: lcs.map((lc) => ({ ...lc, ...row([lc.id]) })), total: row(ids), optedOut: members(base.optedOut, ids, w).size };
}

// The national summary for a term, for people who see every committee.
export async function impactReport(actor: Actor, term: string, now = new Date()) {
  authorize(actor, { action: "report.see", officeId: null });
  const w = termWindow(term, now);
  if (!w) return null;
  const committees = await db().office.count();
  return { term, ongoing: w.until.getTime() === now.getTime(), committees, figures: await figuresFor(null, term, w, await allSpells()) };
}

// Targets are set for this term and the next.
export const editableTerms = (now: Date) => [termOf(now), nextTerm(termOf(now))];

export async function reportTargets(actor: Actor, officeId: number, term: string, now = new Date()) {
  authorize(actor, { action: "report.targets", officeId });
  if (!editableTerms(now).includes(term)) return null;
  const office = await db().office.findUnique({ where: { id: officeId }, select: { id: true, name: true, kind: true } });
  if (!office) return null;
  return { office: { id: office.id, label: officeLabel(office) }, term, targets: await targetsOf(officeId, term) };
}

export async function saveTargets(actor: Actor, officeId: number, term: string, input: Record<string, unknown>, now = new Date()) {
  authorize(actor, { action: "report.targets", officeId });
  if (!editableTerms(now).includes(term)) return { error: "Targets can be set for this term and the next only." };
  const parsed = targetsSchema.safeParse(input);
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  await db().$transaction(
    METRICS.map((m) => {
      const value = parsed.data[m.key];
      const key = { officeId_term_metric: { officeId, term, metric: m.key } };
      return value === null || value === undefined
        ? db().reportTarget.deleteMany({ where: { officeId, term, metric: m.key } })
        : db().reportTarget.upsert({ where: key, create: { officeId, term, metric: m.key, value }, update: { value } });
    }),
  );
  return {};
}
