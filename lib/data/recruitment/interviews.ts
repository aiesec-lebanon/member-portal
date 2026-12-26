import "server-only";

import { type Actor, authorize, Forbidden } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import type { OtherAnswer } from "@/lib/recruitment/form";

// Interviews still to score, for the menu. Decided applicants don't count.
export async function toScoreCount(actor: Actor): Promise<number> {
  return db().interview.count({ where: { personId: actor.personId, savedAt: null, application: { outcome: null } } });
}

export async function myInterviews(actor: Actor) {
  const rows = await db().interview.findMany({
    where: { personId: actor.personId, application: { officeId: { not: null } } },
    select: { id: true, savedAt: true, application: { select: { fullName: true, interviewAt: true, outcome: true, officeId: true } } },
  });
  return rows
    .filter((r) => r.application.officeId !== null)
    .map((r) => ({ id: r.id, name: r.application.fullName, interviewAt: r.application.interviewAt, saved: Boolean(r.savedAt), decided: r.application.outcome !== null }))
    .sort((a, b) => Number(a.saved) - Number(b.saved) || (a.interviewAt?.getTime() ?? Infinity) - (b.interviewAt?.getTime() ?? Infinity));
}

async function ownInterview(actor: Actor, interviewId: string) {
  const interview = await db().interview.findUnique({
    where: { id: interviewId },
    include: { application: true, scores: { select: { criterionId: true, score: true } } },
  });
  if (!interview || interview.personId !== actor.personId || interview.application.officeId === null) throw new Forbidden();
  authorize(actor, { action: "recruit.interview", officeId: interview.application.officeId });
  return interview;
}

export async function getScorecard(actor: Actor, interviewId: string) {
  const interview = await ownInterview(actor, interviewId);
  const a = interview.application;
  const scored = new Set(interview.scores.map((s) => s.criterionId));
  const criteria = (await db().recruitmentCriterion.findMany({ where: { officeId: a.officeId! }, orderBy: { sortOrder: "asc" } })).filter(
    (c) => !c.removedAt || scored.has(c.id),
  );
  return {
    id: interview.id,
    applicationId: a.id,
    saved: Boolean(interview.savedAt),
    note: interview.note ?? "",
    scores: Object.fromEntries(interview.scores.map((s) => [s.criterionId, s.score])) as Record<string, number>,
    criteria: criteria.map((c) => ({ id: c.id, name: c.name })),
    applicant: {
      fullName: a.fullName,
      area: a.area,
      submittedAt: a.submittedAt,
      interviewAt: a.interviewAt,
      university: a.university,
      fieldOfStudy: a.fieldOfStudy,
      motivation: a.motivation,
      cvUrl: a.cvUrl,
      taskLink: a.taskLink,
      otherAnswers: a.otherAnswers as OtherAnswer[],
    },
  };
}

// A partial scorecard can be saved; criteria left out are simply not scored yet.
export async function saveScorecard(actor: Actor, interviewId: string, input: { scores: Record<string, number>; note: string | null }): Promise<void> {
  const interview = await ownInterview(actor, interviewId);
  const criteria = await db().recruitmentCriterion.findMany({ where: { officeId: interview.application.officeId!, removedAt: null }, select: { id: true } });
  const valid = new Set(criteria.map((c) => c.id));
  const scores = Object.entries(input.scores).filter(([id, score]) => valid.has(id) && Number.isInteger(score) && score >= 1 && score <= 4);
  await db().$transaction(async (tx) => {
    await tx.interviewScore.deleteMany({ where: { interviewId, criterionId: { in: [...valid] } } });
    await tx.interviewScore.createMany({ data: scores.map(([criterionId, score]) => ({ interviewId, criterionId, score })) });
    await tx.interview.update({ where: { id: interviewId }, data: { note: input.note, savedAt: new Date() } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "recruitment.score", targetType: "application", targetId: interview.applicationId });
  });
}
