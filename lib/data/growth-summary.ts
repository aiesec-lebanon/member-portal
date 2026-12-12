import "server-only";

import type { Actor } from "@/lib/access/policy";
import { growthAccess } from "@/lib/data/growth";
import { learningRecord } from "@/lib/data/learning";
import { stageOf } from "@/lib/data/reviews";
import { personPlan } from "@/lib/data/talent";
import { db } from "@/lib/db";
import { termOf } from "@/lib/format";

// For the person page: learning for anyone who can open it; goals, reviews and plans for those allowed.
export async function growthSummary(viewer: Actor, personId: number, now = new Date()) {
  const [access, learning] = await Promise.all([growthAccess(viewer, personId, now), learningRecord(viewer, personId)]);
  const [goals, review, plan] = access.read
    ? await Promise.all([
        db().goal.findMany({ where: { personId, term: termOf(now), status: { not: "DROPPED" } }, select: { status: true } }),
        db().review.findFirst({ where: { personId }, select: { id: true, kind: true, term: true, discussedAt: true, parts: { select: { side: true } } }, orderBy: { startedAt: "desc" } }),
        personPlan(viewer, personId, access.talent, now),
      ])
    : [null, null, null];
  return {
    read: access.read,
    learning: { added: learning.added.slice(0, 3), count: learning.added.length + learning.trainings.length },
    goals: goals && { total: goals.length, done: goals.filter((g) => g.status === "DONE").length },
    review: review && { id: review.id, kind: review.kind, term: review.term, stage: stageOf(review.parts, review.discussedAt) },
    plan,
  };
}
