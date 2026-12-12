import "server-only";

import { type Actor, authorize, Forbidden } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { currentMembers } from "@/lib/data/members";
import { summarise } from "@/lib/engagement/pulse";
import { officeLabel } from "@/lib/format";

const DAY = 86_400_000;
const memberOf = (actor: Actor, officeId: number) => actor.standing === "current" && actor.grants.some((g) => g.officeId === officeId);

export async function openPulse(actor: Actor, officeId: number, days: number, now = new Date()) {
  authorize(actor, { action: "checkin.manage", officeId });
  const open = await db().pulse.count({ where: { officeId, closesAt: { gt: now } } });
  if (open) return { error: "A pulse is already open for this committee." };
  await db().pulse.create({ data: { officeId, opensAt: now, closesAt: new Date(now.getTime() + days * DAY), createdById: actor.personId } });
  return {};
}

export async function closePulse(actor: Actor, id: string, now = new Date()) {
  const p = await db().pulse.findUnique({ where: { id }, select: { officeId: true, opensAt: true, closesAt: true } });
  if (!p) throw new Forbidden();
  authorize(actor, { action: "checkin.manage", officeId: p.officeId });
  if (p.closesAt > now) await db().pulse.update({ where: { id }, data: { closesAt: new Date(Math.max(now.getTime(), p.opensAt.getTime() + 1)) } });
}

// A committee's pulses, newest first: each answer with its name, lowest first, and who hasn't answered.
export async function listPulses(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "checkin.manage", officeId });
  const pulses = await db().pulse.findMany({
    where: { officeId },
    select: {
      id: true,
      opensAt: true,
      closesAt: true,
      createdBy: { select: { fullName: true } },
      answers: { select: { score: true, comment: true, person: { select: { fullName: true } } } },
      responders: { select: { personId: true } },
    },
    orderBy: { opensAt: "desc" },
    take: 12,
  });
  return Promise.all(
    pulses.map(async (p) => {
      const answered = new Set(p.responders.map((r) => r.personId));
      const members = await currentMembers(officeId, p.closesAt > now ? now : p.closesAt);
      return {
        id: p.id,
        opensAt: p.opensAt,
        closesAt: p.closesAt,
        open: p.closesAt > now,
        by: p.createdBy?.fullName ?? null,
        count: p.answers.length,
        results: p.answers.length ? summarise(p.answers.map((a) => a.score)) : null,
        answers: p.answers
          .map((a) => ({ name: a.person?.fullName ?? null, score: a.score, comment: a.comment }))
          .sort((a, b) => a.score - b.score || (a.name ?? "").localeCompare(b.name ?? "")),
        notAnswered: members
          .filter((m) => !answered.has(m.id))
          .map((m) => m.fullName)
          .sort((a, b) => a.localeCompare(b)),
      };
    }),
  );
}

// Open pulses in the actor's committees that they haven't answered, for Home.
export async function pulsesToAnswer(actor: Actor, now = new Date()) {
  if (actor.standing !== "current") return [];
  const pulses = await db().pulse.findMany({
    where: { officeId: { in: actor.grants.map((g) => g.officeId) }, opensAt: { lte: now }, closesAt: { gt: now }, responders: { none: { personId: actor.personId } } },
    select: { id: true, closesAt: true, office: { select: { name: true, kind: true } } },
    orderBy: { closesAt: "asc" },
  });
  return pulses.map((p) => ({ id: p.id, closesAt: p.closesAt, committee: officeLabel(p.office) }));
}

export async function answerPulse(actor: Actor, pulseId: string, input: { score: number; comment?: string | null }, now = new Date()) {
  const p = await db().pulse.findUnique({ where: { id: pulseId }, select: { officeId: true, opensAt: true, closesAt: true } });
  if (!p || !memberOf(actor, p.officeId) || p.opensAt > now || p.closesAt <= now) throw new Forbidden();
  await db().$transaction(async (tx) => {
    const first = await tx.pulseResponder.createMany({ data: [{ pulseId, personId: actor.personId }], skipDuplicates: true });
    if (first.count) await tx.pulseAnswer.create({ data: { pulseId, personId: actor.personId, score: input.score, comment: input.comment || null } });
  });
}
