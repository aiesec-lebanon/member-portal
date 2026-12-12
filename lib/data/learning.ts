import "server-only";

import { type Actor, authorize, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { LearningInput } from "@/lib/growth/inputs";

// Anyone who can open their page sees it. Trainings come from Meetings.
export async function learningRecord(viewer: Actor, personId: number) {
  if (viewer.personId !== personId) {
    const positions = await db().position.findMany({ where: { personId }, select: { officeId: true, function: true } });
    authorize(viewer, { action: "person.read", person: { personId, positions } });
  }
  const [added, trainings] = await Promise.all([
    db().learning.findMany({ where: { personId }, orderBy: [{ on: "desc" }, { createdAt: "desc" }] }),
    db().meetingInvite.findMany({
      where: { personId, mark: { in: ["PRESENT", "LATE"] }, meeting: { kind: "TRAINING", cancelledAt: null } },
      select: { meeting: { select: { id: true, title: true, startsAt: true, office: { select: { name: true, kind: true } } } } },
      orderBy: { meeting: { startsAt: "desc" } },
    }),
  ]);
  return {
    added,
    trainings: trainings.map(({ meeting: m }) => ({ id: m.id, title: m.title, startsAt: m.startsAt, office: officeLabel(m.office) })),
    canAdd: viewer.personId === personId && viewer.standing === "current",
  };
}

export async function addLearning(actor: Actor, input: LearningInput): Promise<void> {
  if (actor.standing !== "current") throw new Forbidden();
  await db().learning.create({ data: { ...input, personId: actor.personId } });
}

export async function deleteLearning(actor: Actor, id: string): Promise<void> {
  const { count } = await db().learning.deleteMany({ where: { id, personId: actor.personId } });
  if (count === 0) throw new Forbidden();
}
