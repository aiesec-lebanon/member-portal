import "server-only";

import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { beirutDay, officeLabel } from "@/lib/format";
import type { JourneyKind, LeaveReason } from "@/lib/generated/prisma/enums";

export type JourneyRow = {
  id: string;
  fullName: string;
  startsOn: Date;
  buddy: string | null;
  done: number;
  total: number;
  overdue: number;
  surveySent: boolean;
};

type TaskState = { doneAt: Date | null; dueOn: Date };
const progress = (tasks: TaskState[], today: Date) => ({
  done: tasks.filter((t) => t.doneAt).length,
  total: tasks.length,
  overdue: tasks.filter((t) => !t.doneAt && t.dueOn < today).length,
});

const byLabel = (a: { label: string; kind: string }, b: { label: string; kind: string }) =>
  a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1;

// LCs first, then the MC, which onboards its own members too.
export async function onboardingOffices(actor: Actor, action: "onboard.manage" | "onboard.setup") {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => can(actor, { action, officeId: o.id }))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort(byLabel);
}

export async function listJourneys(actor: Actor, officeId: number, kind: JourneyKind, finished: boolean, now = new Date()) {
  authorize(actor, { action: "onboard.manage", officeId });
  const today = beirutDay(now);
  const [journeys, open] = await Promise.all([
    db().journey.findMany({
      where: { officeId, kind, closedAt: finished ? { not: null } : null },
      select: {
        id: true,
        startsOn: true,
        person: { select: { fullName: true } },
        buddy: { select: { fullName: true } },
        tasks: { select: { doneAt: true, dueOn: true } },
        survey: { select: { journeyId: true } },
      },
      orderBy: finished ? { closedAt: "desc" } : { startsOn: "desc" },
      take: finished ? 100 : undefined,
    }),
    db().journey.groupBy({ by: ["kind"], where: { officeId, closedAt: null }, _count: true }),
  ]);
  const rows: JourneyRow[] = journeys.map((j) => ({
    id: j.id,
    fullName: j.person.fullName,
    startsOn: j.startsOn,
    buddy: j.buddy?.fullName ?? null,
    surveySent: Boolean(j.survey),
    ...progress(j.tasks, today),
  }));
  const count = (k: JourneyKind) => open.find((g) => g.kind === k)?._count ?? 0;
  return { rows, open: { ONBOARDING: count("ONBOARDING"), OFFBOARDING: count("OFFBOARDING") } };
}

async function buddyChoices(officeId: number, personId: number, today: Date) {
  const people = await db().person.findMany({
    where: {
      id: { not: personId },
      purgedAt: null,
      positions: {
        some: { officeId, OR: [{ startsOn: null }, { startsOn: { lte: today } }], AND: [{ OR: [{ endsOn: null }, { endsOn: { gte: today } }] }] },
      },
    },
    select: { id: true, fullName: true },
    orderBy: { fullName: "asc" },
  });
  return people;
}

// The person, their buddy and whoever manages onboarding in that committee.
export async function getJourney(actor: Actor, id: string, now = new Date()) {
  const j = await db().journey.findUnique({
    where: { id },
    include: {
      person: { select: { id: true, fullName: true } },
      office: { select: { name: true, kind: true } },
      buddy: { select: { id: true, fullName: true } },
      tasks: { include: { doneBy: { select: { fullName: true } } }, orderBy: [{ dueOn: "asc" }, { sortOrder: "asc" }] },
      survey: true,
    },
  });
  if (!j) return null;
  const manage = can(actor, { action: "onboard.manage", officeId: j.officeId });
  const self = j.personId === actor.personId;
  if (!manage && !self && j.buddyId !== actor.personId) return null;

  const today = beirutDay(now);
  const open = j.closedAt === null;
  const handovers =
    manage && j.kind === "OFFBOARDING"
      ? await db().handover.findMany({
          where: { position: { personId: j.personId, officeId: j.officeId } },
          select: { body: true, updatedAt: true, position: { select: { title: true } } },
        })
      : [];
  return {
    id: j.id,
    kind: j.kind,
    person: j.person,
    office: officeLabel(j.office),
    officeId: j.officeId,
    startsOn: j.startsOn,
    closedAt: j.closedAt,
    buddy: j.buddy,
    tasks: j.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      details: t.details,
      link: t.link,
      forWhom: t.forWhom,
      dueOn: t.dueOn,
      doneAt: t.doneAt,
      doneBy: t.doneBy?.fullName ?? null,
      overdue: !t.doneAt && t.dueOn < today,
      canTick: manage || (self && t.forWhom === "MEMBER"),
    })),
    survey: manage || self ? j.survey : null,
    handovers: handovers.map((h) => ({ title: h.position.title, body: h.body, updatedAt: h.updatedAt })),
    canManage: manage,
    isSelf: self,
    buddyChoices: manage && open && j.kind === "ONBOARDING" ? await buddyChoices(j.officeId, j.personId, today) : [],
    ...progress(j.tasks, today),
  };
}

// The checklist closes when its last task is ticked, and opens again if one is unticked.
export async function setTaskDone(actor: Actor, taskId: string, done: boolean, now = new Date()): Promise<void> {
  await db().$transaction(async (tx) => {
    const task = await tx.journeyTask.findUnique({
      where: { id: taskId },
      select: { forWhom: true, journey: { select: { id: true, personId: true, officeId: true, closedAt: true } } },
    });
    if (!task) throw new Forbidden();
    const { journey } = task;
    const self = journey.personId === actor.personId && task.forWhom === "MEMBER";
    if (!self) authorize(actor, { action: "onboard.manage", officeId: journey.officeId });
    await tx.journeyTask.update({ where: { id: taskId }, data: done ? { doneAt: now, doneById: actor.personId } : { doneAt: null, doneById: null } });
    const left = await tx.journeyTask.count({ where: { journeyId: journey.id, doneAt: null } });
    const closedAt = left === 0 ? (journey.closedAt ?? now) : null;
    if (closedAt !== journey.closedAt) await tx.journey.update({ where: { id: journey.id }, data: { closedAt } });
  });
}

export async function setBuddy(actor: Actor, journeyId: string, buddyId: number | null, now = new Date()): Promise<void> {
  const j = await db().journey.findUnique({ where: { id: journeyId }, select: { officeId: true, personId: true, kind: true } });
  if (!j || j.kind !== "ONBOARDING") throw new Forbidden();
  authorize(actor, { action: "onboard.manage", officeId: j.officeId });
  if (buddyId !== null) {
    const choices = await buddyChoices(j.officeId, j.personId, beirutDay(now));
    if (!choices.some((c) => c.id === buddyId)) throw new Forbidden();
  }
  await db().journey.update({ where: { id: journeyId }, data: { buddyId } });
}

export type SurveyInput = { reason: LeaveReason; recommend: number; comment: string };

export async function saveExitSurvey(actor: Actor, journeyId: string, input: SurveyInput): Promise<void> {
  const j = await db().journey.findUnique({ where: { id: journeyId }, select: { personId: true, kind: true } });
  if (!j || j.kind !== "OFFBOARDING" || j.personId !== actor.personId) throw new Forbidden();
  const data = { reason: input.reason, recommend: input.recommend, comment: input.comment || null, savedAt: new Date() };
  await db().exitSurvey.upsert({ where: { journeyId }, create: { journeyId, ...data }, update: data });
}

// Home cards: your own checklist and the newcomers you are a buddy to.
export async function myJourneys(actor: Actor, now = new Date()) {
  const today = beirutDay(now);
  const [own, buddying] = await Promise.all([
    db().journey.findMany({
      where: { personId: actor.personId, closedAt: null },
      select: {
        id: true,
        kind: true,
        buddy: { select: { fullName: true } },
        survey: { select: { journeyId: true } },
        tasks: { select: { id: true, title: true, link: true, forWhom: true, dueOn: true, doneAt: true }, orderBy: [{ dueOn: "asc" }, { sortOrder: "asc" }] },
      },
      orderBy: { startsOn: "desc" },
    }),
    db().journey.findMany({
      where: { buddyId: actor.personId, closedAt: null },
      select: { id: true, person: { select: { fullName: true } }, tasks: { select: { doneAt: true, dueOn: true } } },
    }),
  ]);
  return {
    own: own.map((j) => ({
      id: j.id,
      kind: j.kind,
      buddy: j.buddy?.fullName ?? null,
      surveySent: Boolean(j.survey),
      next: j.tasks.filter((t) => t.forWhom === "MEMBER" && !t.doneAt).slice(0, 3).map((t) => ({ ...t, overdue: t.dueOn < today })),
      ...progress(j.tasks, today),
    })),
    buddying: buddying.map((j) => ({ id: j.id, fullName: j.person.fullName, ...progress(j.tasks, today) })),
  };
}
