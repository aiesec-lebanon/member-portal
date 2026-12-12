import { beirutDay } from "@/lib/format";
import type { AiesecValue, GoalStatus, LeaveReason, LearningKind, MeetingKind, Outcome } from "@/lib/generated/prisma/enums";
import { termDays } from "@/lib/growth/rules";
import { attended, type Mark, meetingHours, termBounds } from "@/lib/meetings/rules";

// Averages of people's answers show only from this many.
export const MIN_ANSWERS = 5;
const DAY = 86_400_000;

export function previousTerm(term: string): string {
  const start = (Number(term.slice(0, 2)) + 99) % 100;
  const yy = (n: number) => String(n % 100).padStart(2, "0");
  return `${yy(start)}.${yy(start + 1)}`;
}

// The term and the ones before it, oldest first.
export function lastTerms(term: string, count: number): string[] {
  const terms = [term];
  while (terms.length < count) terms.unshift(previousTerm(terms[0]));
  return terms;
}

// Moments compare with from/until; date-only columns with firstDay/endDay (midnight UTC, end exclusive).
export type Window = { from: Date; until: Date; firstDay: Date; endDay: Date };

// The current term counts up to now; a term that hasn't started has no window.
export function termWindow(term: string, now: Date): Window | null {
  const bounds = termBounds(term);
  if (!bounds || bounds.from > now) return null;
  const days = termDays(term);
  const ongoing = bounds.to > now;
  return {
    from: bounds.from,
    until: ongoing ? now : bounds.to,
    firstDay: new Date(`${days.from}T00:00:00Z`),
    endDay: ongoing ? new Date(beirutDay(now).getTime() + DAY) : new Date(`${days.to}T00:00:00Z`),
  };
}

export const within = (date: Date, w: Window) => date >= w.from && date < w.until;
export const withinDays = (day: Date, w: Window) => day >= w.firstDay && day < w.endDay;

export type Share = { count: number; of: number; percent: number | null };
export const share = (count: number, of: number): Share => ({ count, of, percent: of === 0 ? null : Math.round((count / of) * 100) });
const round1 = (n: number) => Math.round(n * 10) / 10;
const average = (values: number[]) => (values.length < MIN_ANSWERS ? null : round1(values.reduce((a, b) => a + b, 0) / values.length));

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function tally<T extends string>(items: T[]): { key: T; count: number }[] {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

// One role held by one person in one committee. Leader: a team leader, VP or president role.
export type Spell = { personId: number; officeId: number; startsOn: Date | null; endsOn: Date | null; leader: boolean };

const heldIn = (s: Spell, w: Window) => (s.startsOn === null || s.startsOn < w.endDay) && (s.endsOn === null || s.endsOn >= w.firstDay);

// Everyone with a role in these committees (all of them for null) at some point in the window.
export function members(spells: Spell[], officeIds: number[] | null, w: Window): Set<number> {
  return new Set(spells.filter((s) => (officeIds === null || officeIds.includes(s.officeId)) && heldIn(s, w)).map((s) => s.personId));
}

// Joined: first role anywhere starts in the window. Left: last role anywhere ends in it.
// Stayed: last term's members who hold a role anywhere in this one.
export function peopleFigures(spells: Spell[], officeIds: number[] | null, w: Window, previous: Window | null) {
  const here = members(spells, officeIds, w);
  const anywhere = members(spells, null, w);
  const before = previous ? [...members(spells, officeIds, previous)] : [];
  const mine = (id: number) => spells.filter((s) => s.personId === id);
  const starts = (id: number) => mine(id).map((s) => s.startsOn);
  const ends = (id: number) => mine(id).map((s) => s.endsOn);
  const ids = [...here];
  return {
    members: ids.length,
    leaders: ids.filter((id) => mine(id).some((s) => s.leader && (officeIds === null || officeIds.includes(s.officeId)) && heldIn(s, w))).length,
    joined: ids.filter((id) => {
      const all = starts(id);
      if (all.includes(null)) return false;
      const first = new Date(Math.min(...all.map((d) => d!.getTime())));
      return withinDays(first, w);
    }).length,
    left: ids.filter((id) => {
      const all = ends(id);
      if (all.includes(null)) return false;
      const last = new Date(Math.max(...all.map((d) => d!.getTime())));
      return withinDays(last, w);
    }).length,
    stayed: share(before.filter((id) => anywhere.has(id)).length, before.length),
  };
}

export type ApplicationRow = { submittedAt: Date; outcome: Outcome | null; decidedAt: Date | null };

export function recruitmentFigures(applications: ApplicationRow[]) {
  const decided = applications.filter((a) => a.outcome !== null && a.decidedAt !== null);
  const outcome = (o: Outcome) => applications.filter((a) => a.outcome === o).length;
  return {
    applications: applications.length,
    joined: outcome("JOINED"),
    notSelected: outcome("NOT_SELECTED"),
    withdrew: outcome("WITHDREW"),
    open: applications.filter((a) => a.outcome === null).length,
    daysToDecision: median(decided.map((a) => Math.max(0, Math.round((a.decidedAt!.getTime() - a.submittedAt.getTime()) / DAY)))),
  };
}

export type SurveyRow = { reason: LeaveReason; recommend: number };

// Each newcomer's checklist as done flags, one per task.
export function onboardingFigures(newcomers: boolean[][], leavers: number, surveys: SurveyRow[]) {
  return {
    newcomers: newcomers.length,
    finished: share(newcomers.filter((tasks) => tasks.length > 0 && tasks.every(Boolean)).length, newcomers.length),
    leavers,
    surveys: surveys.length,
    reasons: tally(surveys.map((s) => s.reason)),
    recommend: average(surveys.map((s) => s.recommend)),
  };
}

export type MeetingRow = { kind: MeetingKind; startsAt: Date; endsAt: Date; marks: (Mark | null)[] };

// Attendance as on Hours: excused and unmarked don't count either way.
export function meetingFigures(meetings: MeetingRow[], loggedHours: number, memberCount: number) {
  const marks = meetings.flatMap((m) => m.marks).filter((m): m is Mark => m !== null && m !== "EXCUSED");
  const fromMeetings = meetings.reduce((sum, m) => sum + m.marks.filter(attended).length * meetingHours(m.startsAt, m.endsAt), 0);
  const hours = round1(fromMeetings + loggedHours);
  const trainings = meetings.filter((m) => m.kind === "TRAINING");
  return {
    held: meetings.length,
    attendance: share(marks.filter(attended).length, marks.length),
    hours,
    fromMeetings: round1(fromMeetings),
    logged: round1(loggedHours),
    perMember: memberCount === 0 ? null : round1(hours / memberCount),
    trainings: trainings.length,
    trainingsAttended: trainings.reduce((sum, m) => sum + m.marks.filter(attended).length, 0),
  };
}

// Pulse answers carry no name, so they can't leave out anyone who opted out.
export function engagementFigures(values: AiesecValue[], checkIns: number, pulseScores: number[]) {
  return {
    recognition: values.length,
    byValue: tally(values),
    checkIns,
    pulseAnswers: pulseScores.length,
    pulse: average(pulseScores),
  };
}

export type GrowthRows = {
  goals: { personId: number; status: GoalStatus }[];
  reviews: { personId: number; discussed: boolean }[];
  learning: LearningKind[];
  plans: number;
};

export function growthFigures(rows: GrowthRows, memberIds: Set<number>) {
  const goals = rows.goals.filter((g) => memberIds.has(g.personId) && g.status !== "DROPPED");
  const reviewed = new Set(rows.reviews.filter((r) => r.discussed && memberIds.has(r.personId)).map((r) => r.personId));
  return {
    withGoals: share(new Set(goals.map((g) => g.personId)).size, memberIds.size),
    goalsDone: share(goals.filter((g) => g.status === "DONE").length, goals.length),
    reviewed: share(reviewed.size, memberIds.size),
    discussed: rows.reviews.filter((r) => r.discussed && memberIds.has(r.personId)).length,
    learning: rows.learning.length,
    learningByKind: tally(rows.learning),
    nextTerm: share(rows.plans, memberIds.size),
  };
}
