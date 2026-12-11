import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { inScope, resolveRights } from "@/lib/access/rights";
import { isActive, resolveAccess } from "@/lib/access/roles";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { dateAndTime, firstName, officeLabel } from "@/lib/format";
import type { EmailKind, Outcome } from "@/lib/generated/prisma/enums";
import { EMAILS, fillTemplate, mailtoLink } from "@/lib/recruitment/defaults";
import type { OtherAnswer } from "@/lib/recruitment/form";

import { ensureSetup, type Tx } from "./setup";

async function officeOf(tx: Tx, id: string): Promise<number | null> {
  const found = await tx.application.findUnique({ where: { id }, select: { officeId: true } });
  if (!found) throw new Forbidden();
  return found.officeId;
}

// Others' scores stay hidden from an interviewer until they save their own.
export async function getApplicant(actor: Actor, id: string) {
  const officeId = await officeOf(db(), id);
  authorize(actor, { action: "recruit.see", officeId });
  const a = await db().application.findUniqueOrThrow({
    where: { id },
    include: {
      office: { select: { id: true, name: true, kind: true } },
      round: { select: { id: true, name: true } },
      keptFrom: { select: { name: true } },
      moves: { orderBy: { at: "asc" }, select: { stepId: true, outcome: true, at: true } },
      interviews: {
        orderBy: { person: { fullName: "asc" } },
        select: { id: true, personId: true, note: true, savedAt: true, person: { select: { fullName: true } }, scores: { select: { criterionId: true, score: true } } },
      },
    },
  });
  const [steps, criteria, twice] = await Promise.all([
    officeId === null ? [] : db().recruitmentStep.findMany({ where: { officeId }, orderBy: { sortOrder: "asc" } }),
    officeId === null ? [] : db().recruitmentCriterion.findMany({ where: { officeId }, orderBy: { sortOrder: "asc" } }),
    a.email ? db().application.count({ where: { roundId: a.roundId, email: a.email } }) : 0,
  ]);

  const mine = a.interviews.find((i) => i.personId === actor.personId);
  const blind = Boolean(mine && !mine.savedAt);
  const saved = a.interviews.filter((i) => i.savedAt);
  const scored = new Set(saved.flatMap((i) => i.scores.map((s) => s.criterionId)));
  const shownCriteria = criteria.filter((c) => !c.removedAt || scored.has(c.id));
  const averages = shownCriteria.map((c) => {
    const given = saved.flatMap((i) => i.scores.filter((s) => s.criterionId === c.id).map((s) => s.score));
    return { id: c.id, name: c.name, average: given.length ? given.reduce((x, y) => x + y, 0) / given.length : null };
  });
  const all = averages.flatMap((c) => (c.average === null ? [] : [c.average]));

  const reached = (stepId: string) => a.moves.filter((m) => m.stepId === stepId).at(-1)?.at ?? null;
  const current = steps.find((s) => s.id === a.stepId);
  const track = steps
    .filter((s) => s.enabled)
    .map((s) => {
      const done = Boolean(current && (s.sortOrder < current.sortOrder || (s.id === current.id && a.outcome)));
      return { id: s.id, name: s.name, kind: s.kind, done, reachedAt: done || s.id === a.stepId ? reached(s.id) : null, current: s.id === a.stepId && !a.outcome };
    });
  const task = steps.find((s) => s.kind === "TASK" && s.enabled) ?? null;
  const taskSentAt = task ? reached(task.id) : null;
  const decidedAt = a.outcome ? (a.moves.filter((m) => m.outcome === a.outcome).at(-1)?.at ?? null) : null;

  return {
    id: a.id,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    birthday: a.birthday,
    university: a.university,
    fieldOfStudy: a.fieldOfStudy,
    area: a.area,
    motivation: a.motivation,
    cvUrl: a.cvUrl,
    keep: a.keep,
    otherAnswers: a.otherAnswers as OtherAnswer[],
    taskLink: a.taskLink,
    interviewAt: a.interviewAt,
    submittedAt: a.submittedAt,
    outcome: a.outcome,
    decidedAt,
    office: a.office ? { id: a.office.id, label: officeLabel(a.office) } : null,
    round: a.round,
    keptFrom: a.keptFrom?.name ?? null,
    twice: twice > 1,
    stepId: a.stepId,
    track,
    task: task && { text: task.task, dueDays: task.dueDays, sentAt: taskSentAt },
    interviewers: a.interviews.map((i) => ({ personId: i.personId, name: i.person.fullName, saved: Boolean(i.savedAt) })),
    scores: blind ? null : { criteria: averages, overall: all.length ? all.reduce((x, y) => x + y, 0) / all.length : null, cards: saved.length },
    notes: blind ? [] : saved.filter((i) => i.note).map((i) => ({ name: firstName(i.person.fullName), note: i.note! })),
    myInterviewId: mine?.id ?? null,
    canMove: can(actor, { action: "recruit.move", officeId }),
    canTransfer: can(actor, { action: "recruit.move", officeId: null }),
    canDelete: can(actor, { action: "recruit.rounds" }),
  };
}

export type Applicant = Awaited<ReturnType<typeof getApplicant>>;

async function changeApplication(actor: Actor, id: string, run: (tx: Tx, officeId: number | null) => Promise<void>) {
  await db().$transaction(async (tx) => {
    const officeId = await officeOf(tx, id);
    authorize(actor, { action: "recruit.move", officeId });
    await run(tx, officeId);
  });
}

export async function moveToStep(actor: Actor, id: string, stepId: string): Promise<void> {
  await changeApplication(actor, id, async (tx, officeId) => {
    const step = await tx.recruitmentStep.findFirst({ where: { id: stepId, officeId: officeId ?? -1, enabled: true } });
    if (!step) throw new Forbidden();
    await tx.application.update({ where: { id }, data: { stepId, outcome: null } });
    await tx.applicationMove.create({ data: { applicationId: id, stepId } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.move", targetType: "application", targetId: id });
  });
}

// Null takes a decision back, so the applicant is in their step again.
export async function decide(actor: Actor, id: string, outcome: Outcome | null): Promise<void> {
  await changeApplication(actor, id, async (tx, officeId) => {
    if (officeId === null && outcome !== "WITHDREW" && outcome !== null) throw new Forbidden();
    await tx.application.update({ where: { id }, data: { outcome } });
    if (outcome) await tx.applicationMove.create({ data: { applicationId: id, outcome } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.decide", targetType: "application", targetId: id, meta: { outcome: outcome ?? "reopened" } });
  });
}

// To another LC: the applicant starts again at its Applied step, with no interviews.
export async function transfer(actor: Actor, id: string, toOfficeId: number): Promise<void> {
  await changeApplication(actor, id, async (tx) => {
    authorize(actor, { action: "recruit.move", officeId: null });
    const office = await tx.office.findFirst({ where: { id: toOfficeId, kind: "LC" }, select: { id: true } });
    if (!office) throw new Forbidden();
    const { appliedId } = await ensureSetup(tx, toOfficeId);
    await tx.interview.deleteMany({ where: { applicationId: id } });
    await tx.application.update({ where: { id }, data: { officeId: toOfficeId, stepId: appliedId, outcome: null, interviewAt: null } });
    await tx.applicationMove.create({ data: { applicationId: id, stepId: appliedId } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.transfer", targetType: "application", targetId: id, meta: { to: toOfficeId } });
  });
}

// Someone kept from an earlier round joins this one at Applied.
export async function addKept(actor: Actor, id: string, roundId: string): Promise<void> {
  await changeApplication(actor, id, async (tx, officeId) => {
    const a = await tx.application.findUniqueOrThrow({ where: { id }, select: { roundId: true, outcome: true, keep: true } });
    if (officeId === null || a.outcome !== "NOT_SELECTED" || !a.keep || a.roundId === roundId) throw new Forbidden();
    await tx.recruitmentRound.findUniqueOrThrow({ where: { id: roundId }, select: { id: true } });
    const { appliedId } = await ensureSetup(tx, officeId);
    await tx.interview.deleteMany({ where: { applicationId: id } });
    await tx.application.update({ where: { id }, data: { roundId, keptFromId: a.roundId, stepId: appliedId, outcome: null, interviewAt: null, taskLink: null } });
    await tx.applicationMove.deleteMany({ where: { applicationId: id } });
    await tx.applicationMove.create({ data: { applicationId: id, stepId: appliedId } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.add_kept", targetType: "application", targetId: id });
  });
}

// Only when the applicant asks. Their CV stays in Drive, so its link is listed for someone to delete there.
export async function deleteApplication(actor: Actor, id: string): Promise<void> {
  authorize(actor, { action: "recruit.rounds" });
  await db().$transaction(async (tx) => {
    const a = await tx.application.findUnique({ where: { id }, select: { cvUrl: true, round: { select: { name: true } } } });
    if (!a) throw new Forbidden();
    if (a.cvUrl) await tx.cvDeletion.create({ data: { url: a.cvUrl, roundName: a.round?.name ?? "No round" } });
    await tx.application.delete({ where: { id } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.delete", targetType: "application", targetId: id });
  });
}

export async function setTaskLink(actor: Actor, id: string, link: string | null): Promise<void> {
  await changeApplication(actor, id, async (tx) => {
    await tx.application.update({ where: { id }, data: { taskLink: link } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.task_link", targetType: "application", targetId: id });
  });
}

// People in the LC or the MC whose role may interview for this LC.
export async function interviewerChoices(officeId: number, now = new Date()): Promise<{ personId: number; name: string }[]> {
  const [positions, rules, matrix] = await Promise.all([
    db().position.findMany({
      where: { officeId: { in: [officeId, MC_OFFICE_ID] }, person: { purgedAt: null } },
      include: { office: { select: { kind: true } }, person: { select: { fullName: true } } },
    }),
    db().roleRule.findMany({ where: { active: true } }),
    db().accessRight.findMany(),
  ]);
  const people = new Map<number, { name: string; rows: typeof positions }>();
  for (const p of positions) {
    if (!isActive({ ...p, officeKind: p.office.kind }, now)) continue;
    const entry = people.get(p.personId) ?? { name: p.person.fullName, rows: [] };
    entry.rows.push(p);
    people.set(p.personId, entry);
  }
  return [...people.entries()]
    .filter(([, { rows }]) => {
      const { grants } = resolveAccess(rows.map((p) => ({ ...p, officeKind: p.office.kind })), rules, now);
      return inScope(resolveRights(grants, matrix).interview, officeId);
    })
    .map(([personId, { name }]) => ({ personId, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// One time per applicant. An interviewer who already saved a scorecard stays on it.
export async function schedule(actor: Actor, id: string, input: { interviewAt: Date | null; interviewerIds: number[] }, now = new Date()): Promise<void> {
  const officeId = await officeOf(db(), id);
  authorize(actor, { action: "recruit.move", officeId });
  if (officeId === null) throw new Forbidden();
  const allowed = new Set((await interviewerChoices(officeId, now)).map((c) => c.personId));
  const existing = await db().interview.findMany({ where: { applicationId: id }, select: { personId: true, savedAt: true } });
  const keep = new Set([...input.interviewerIds.filter((p) => allowed.has(p)), ...existing.filter((i) => i.savedAt).map((i) => i.personId)]);
  await db().$transaction(async (tx) => {
    await tx.application.update({ where: { id }, data: { interviewAt: input.interviewAt } });
    await tx.interview.deleteMany({ where: { applicationId: id, savedAt: null, personId: { notIn: [...keep] } } });
    await tx.interview.createMany({ data: [...keep].map((personId) => ({ applicationId: id, personId })), skipDuplicates: true });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.schedule", targetType: "application", targetId: id, meta: { interviewers: keep.size } });
  });
}

const listNames = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

const DAY = 86_400_000;

// The LC's emails, filled in for this applicant, as links that open the sender's own mail.
export async function applicantEmails(actor: Actor, a: Applicant, now = new Date()): Promise<{ kind: EmailKind; label: string; href: string }[]> {
  if (!a.email || !a.office) return [];
  const officeId = a.office.id;
  const [saved, me, title] = await Promise.all([
    db().emailTemplate.findMany({ where: { officeId } }),
    db().person.findUnique({ where: { id: actor.personId }, select: { fullName: true } }),
    db().position.findFirst({
      where: { personId: actor.personId, officeId: { in: [officeId, MC_OFFICE_ID] }, OR: [{ endsOn: null }, { endsOn: { gte: now } }] },
      orderBy: { startsOn: "desc" },
      select: { title: true },
    }),
  ]);
  const due = a.task?.dueDays ? new Date((a.task.sentAt ?? now).getTime() + a.task.dueDays * DAY) : null;
  const values = {
    "first name": firstName(a.fullName),
    "interview time": a.interviewAt ? dateAndTime(a.interviewAt) : null,
    interviewers: listNames(a.interviewers.map((i) => i.name)) || null,
    task: a.task?.text ?? null,
    "due date": due ? new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Beirut" }).format(due) : null,
    "your name": me?.fullName ?? null,
    "your role": title?.title ?? null,
    committee: a.office.label,
  };
  return EMAILS.filter((e) => e.kind !== "TASK" || a.task)
    .filter((e) => e.kind !== "KEPT" || a.keep)
    .map((e) => {
      const own = saved.find((s) => s.kind === e.kind);
      return { kind: e.kind, label: e.label, href: mailtoLink(a.email!, fillTemplate(own?.subject ?? e.subject, values), fillTemplate(own?.body ?? e.body, values)) };
    });
}
