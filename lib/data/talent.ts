import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { hoursSummary } from "@/lib/data/hours";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import { termsServed } from "@/lib/engagement/badges";
import { officeLabel, termOf } from "@/lib/format";
import type { PlanInput } from "@/lib/growth/inputs";
import { nextTerm, rank, wantsSeat } from "@/lib/growth/rules";
import { LEAD_AIMS } from "@/lib/growth/values";

export async function talentOffices(actor: Actor) {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => can(actor, { action: "talent.see", officeId: o.id }))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

export async function myPlan(actor: Actor, now = new Date()) {
  const term = nextTerm(termOf(now));
  const plan = await db().nextTermPlan.findUnique({ where: { personId_term: { personId: actor.personId, term } } });
  return { term, plan, canEdit: actor.standing === "current" };
}

// The functions in the member's committees now, to pick from.
export async function planFunctions(actor: Actor, now = new Date()): Promise<string[]> {
  const offices = [...new Set(actor.grants.map((g) => g.officeId))];
  const rows = await db().position.findMany({
    where: { officeId: { in: offices }, function: { not: null }, OR: [{ endsOn: null }, { endsOn: { gte: now } }] },
    select: { function: true },
    distinct: ["function"],
  });
  return rows.map((r) => r.function!).sort((a, b) => a.localeCompare(b));
}

// A plan can change until the term it's for begins.
export async function savePlan(actor: Actor, input: PlanInput, now = new Date()): Promise<void> {
  if (actor.standing !== "current") throw new Forbidden();
  const term = nextTerm(termOf(now));
  await db().nextTermPlan.upsert({ where: { personId_term: { personId: actor.personId, term } }, create: { ...input, personId: actor.personId, term }, update: input });
}

export async function personPlan(viewer: Actor, personId: number, talent: boolean, now = new Date()) {
  if (!talent) return null;
  return db().nextTermPlan.findUnique({ where: { personId_term: { personId, term: nextTerm(termOf(now)) } } });
}

// Who wants to lead next term, who holds each seat now, and who is stepping back.
export async function talentBoard(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "talent.see", officeId });
  const term = termOf(now);
  const next = nextTerm(term);
  const members = await currentMembers(officeId, now);
  const ids = members.map((m) => m.id);
  const [plans, positions] = await Promise.all([
    db().nextTermPlan.findMany({ where: { personId: { in: ids }, term: next } }),
    db().position.findMany({ where: { personId: { in: ids } }, select: { personId: true, startsOn: true, endsOn: true } }),
  ]);
  const planOf = new Map(plans.map((p) => [p.personId, p]));
  const leading = members.filter((m) => LEAD_AIMS.includes(planOf.get(m.id)?.aim ?? "STAY"));
  const hours = new Map(await Promise.all(leading.map(async (m) => [m.id, await hoursSummary(m.id, term, now)] as const)));
  const candidates = leading
    .map((m) => {
      const plan = planOf.get(m.id)!;
      const roles = positions.filter((p) => p.personId === m.id && p.startsOn).map((p) => ({ startsOn: p.startsOn!, endsOn: p.endsOn }));
      const h = hours.get(m.id);
      return { id: m.id, fullName: m.fullName, role: m.role, title: m.title, aim: plan.aim, function: plan.function, why: plan.why, terms: termsServed(roles, now), hours: h?.total ?? 0, rate: h?.rate ?? null };
    })
    .sort((a, b) => LEAD_AIMS.indexOf(a.aim) - LEAD_AIMS.indexOf(b.aim) || a.fullName.localeCompare(b.fullName));
  const mc = officeId === MC_OFFICE_ID;
  return {
    term: next,
    total: members.length,
    answered: plans.length,
    candidates,
    seats: members
      .filter((m) => rank(m.role) >= 1)
      .sort((a, b) => rank(b.role) - rank(a.role) || a.fullName.localeCompare(b.fullName))
      .map((m) => ({ id: m.id, fullName: m.fullName, role: m.role, title: m.title, wanted: candidates.filter((c) => c.id !== m.id && wantsSeat(c, m.role, mc)).map((c) => ({ id: c.id, fullName: c.fullName })) })),
    steppingBack: members.filter((m) => planOf.get(m.id)?.aim === "STEP_BACK").map((m) => ({ id: m.id, fullName: m.fullName, why: planOf.get(m.id)!.why })),
    unsure: members.filter((m) => planOf.get(m.id)?.aim === "NOT_SURE").map((m) => ({ id: m.id, fullName: m.fullName })),
  };
}
