import "server-only";

import { type Actor, can, Forbidden } from "@/lib/access/policy";
import type { Grant } from "@/lib/access/roles";
import { currentRoles } from "@/lib/data/members";
import { db } from "@/lib/db";
import { termOf } from "@/lib/format";
import type { GoalInput } from "@/lib/growth/inputs";
import { rank, topGrant } from "@/lib/growth/rules";
import { MAX_GOALS } from "@/lib/growth/values";

// The highest role in each committee, as a reviewee.
export function topRoles(grants: Grant[]): Grant[] {
  return [...new Set(grants.map((g) => g.officeId))].map((o) => topGrant(grants.filter((g) => g.officeId === o))!).filter((g) => rank(g) >= 0);
}

// The LCP, MCP or Review people holders there: they also open past reviews.
export const reviewsCommittee = (actor: Actor, officeId: number) => can(actor, { action: "review.write", person: { tier: "MEMBER", officeId, function: null } });

export type GrowthAccess = { fullName: string | null; self: boolean; reviewIn: Grant[]; read: boolean; write: boolean; talent: boolean };

export async function growthAccess(viewer: Actor, personId: number, now = new Date()): Promise<GrowthAccess> {
  const self = viewer.personId === personId;
  const [grants, offices, person] = await Promise.all([
    currentRoles(personId, now),
    db().position.findMany({ where: { personId }, select: { officeId: true }, distinct: ["officeId"] }),
    db().person.findUnique({ where: { id: personId }, select: { fullName: true } }),
  ]);
  const roles = topRoles(grants);
  const reviewIn = self ? [] : roles.filter((person) => can(viewer, { action: "review.write", person }));
  return {
    fullName: person?.fullName ?? null,
    self,
    reviewIn,
    // Whoever reviews a committee keeps seeing the growth of people who have left it.
    read: self || reviewIn.length > 0 || offices.some((o) => !roles.some((r) => r.officeId === o.officeId) && reviewsCommittee(viewer, o.officeId)),
    write: (self && viewer.standing === "current") || reviewIn.length > 0,
    talent: self || roles.some((r) => can(viewer, { action: "talent.see", officeId: r.officeId })),
  };
}

export async function goalsFor(viewer: Actor, personId: number, term: string, now = new Date()) {
  const access = await growthAccess(viewer, personId, now);
  if (!access.read) throw new Forbidden();
  const goals = await db().goal.findMany({ where: { personId, term }, include: { by: { select: { fullName: true } } }, orderBy: { createdAt: "asc" } });
  return { goals, canEdit: access.write && term === termOf(now), full: goals.length >= MAX_GOALS };
}

async function editableGoal(actor: Actor, id: string, now: Date) {
  const goal = await db().goal.findUnique({ where: { id }, select: { personId: true, term: true } });
  if (!goal || goal.term !== termOf(now) || !(await growthAccess(actor, goal.personId, now)).write) throw new Forbidden();
  return goal;
}

export async function addGoal(actor: Actor, personId: number, input: GoalInput, now = new Date()): Promise<{ error?: string }> {
  if (!(await growthAccess(actor, personId, now)).write) throw new Forbidden();
  const term = termOf(now);
  if ((await db().goal.count({ where: { personId, term } })) >= MAX_GOALS) return { error: `Keep it to ${MAX_GOALS} goals a term. Delete one to add another.` };
  await db().goal.create({ data: { ...input, personId, term, byId: actor.personId } });
  return {};
}

export async function updateGoal(actor: Actor, id: string, input: GoalInput, now = new Date()): Promise<number> {
  const goal = await editableGoal(actor, id, now);
  await db().goal.update({ where: { id }, data: input });
  return goal.personId;
}

export async function deleteGoal(actor: Actor, id: string, now = new Date()): Promise<number> {
  const goal = await editableGoal(actor, id, now);
  await db().goal.delete({ where: { id } });
  return goal.personId;
}
