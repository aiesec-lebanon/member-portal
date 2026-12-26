import "server-only";

import { type Actor, authorize, can } from "@/lib/access/policy";
import type { PolicyInput } from "@/lib/compliance/inputs";
import { hasAccepted, mustAccept } from "@/lib/compliance/rules";
import type { PolicyAudience } from "@/lib/compliance/values";
import { recordAudit } from "@/lib/data/audit";
import { currentMembers, currentRoles } from "@/lib/data/members";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";

const policyFields = { id: true, title: true, body: true, link: true, audience: true, version: true, retiredAt: true, updatedAt: true } as const;
const audienceOf = (audience: string) => audience as PolicyAudience;

// The signed-in person's policies: those they must accept, and any they accepted before.
export async function myPolicies(actor: Actor) {
  const [policies, accepted] = await Promise.all([
    db().policy.findMany({ where: { retiredAt: null }, select: policyFields, orderBy: { createdAt: "asc" } }),
    db().policyAcceptance.findMany({ where: { personId: actor.personId }, select: { policyId: true, version: true, acceptedAt: true } }),
  ]);
  const manage = can(actor, { action: "policy.manage" });
  return policies
    .map((p) => {
      const mine = accepted.filter((a) => a.policyId === p.id);
      const current = mine.find((a) => a.version === p.version);
      return {
        ...p,
        audience: audienceOf(p.audience),
        required: actor.standing === "current" && mustAccept(audienceOf(p.audience), actor.grants),
        acceptedAt: current?.acceptedAt ?? null,
        acceptedBefore: !current && mine.length > 0,
      };
    })
    .filter((p) => p.required || p.acceptedAt || p.acceptedBefore || manage);
}

export async function policiesToAccept(actor: Actor) {
  if (actor.standing !== "current") return [];
  return (await myPolicies(actor)).filter((p) => p.required && !p.acceptedAt).map((p) => ({ id: p.id, title: p.title }));
}

export async function acceptPolicy(actor: Actor, policyId: string) {
  const policy = await db().policy.findUnique({ where: { id: policyId }, select: { version: true, audience: true, retiredAt: true } });
  if (!policy || policy.retiredAt || actor.standing !== "current" || !mustAccept(audienceOf(policy.audience), actor.grants)) throw new Error("Not asked to accept");
  await db().policyAcceptance.createMany({ data: [{ policyId, personId: actor.personId, version: policy.version }], skipDuplicates: true });
}

export async function retiredPolicies(actor: Actor) {
  authorize(actor, { action: "policy.manage" });
  return db().policy.findMany({ where: { retiredAt: { not: null } }, select: policyFields, orderBy: { retiredAt: "desc" } });
}

export async function getPolicy(actor: Actor, id: string) {
  authorize(actor, { action: "policy.manage" });
  const policy = await db().policy.findUnique({ where: { id }, select: policyFields });
  return policy && { ...policy, audience: audienceOf(policy.audience) };
}

// "Again" makes a new version, so everyone in the audience accepts it again.
export async function savePolicy(actor: Actor, id: string | null, input: PolicyInput) {
  authorize(actor, { action: "policy.manage" });
  const { again, ...fields } = input;
  return db().$transaction(async (tx) => {
    const saved = id
      ? await tx.policy.update({ where: { id }, data: { ...fields, updatedById: actor.personId, ...(again ? { version: { increment: 1 } } : {}) } })
      : await tx.policy.create({ data: { ...fields, updatedById: actor.personId } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "policy.save", targetType: "policy", targetId: saved.id, meta: { version: saved.version } });
    return saved.id;
  });
}

export async function setPolicyRetired(actor: Actor, id: string, retired: boolean, now = new Date()) {
  authorize(actor, { action: "policy.manage" });
  await db().$transaction(async (tx) => {
    await tx.policy.update({ where: { id }, data: { retiredAt: retired ? now : null, updatedById: actor.personId } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: retired ? "policy.retire" : "policy.restore", targetType: "policy", targetId: id });
  });
}

// Committees whose acceptances the actor tracks. LCs first.
export async function policyOffices(actor: Actor) {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => can(actor, { action: "policy.track", officeId: o.id }))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

// Each policy in force, with who in the committee has accepted its current version and who hasn't.
export async function acceptanceTable(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "policy.track", officeId });
  const [members, policies] = await Promise.all([
    currentMembers(officeId, now),
    db().policy.findMany({ where: { retiredAt: null }, select: { id: true, title: true, audience: true, version: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const accepted = await db().policyAcceptance.findMany({
    where: { personId: { in: members.map((m) => m.id) }, OR: policies.map((p) => ({ policyId: p.id, version: p.version })) },
    select: { policyId: true, personId: true },
  });
  return policies.map((p) => {
    const asked = members.filter((m) => p.audience === "ALL" || m.leads);
    const done = new Set(accepted.filter((a) => a.policyId === p.id).map((a) => a.personId));
    return {
      id: p.id,
      title: p.title,
      audience: audienceOf(p.audience),
      asked: asked.length,
      accepted: asked.filter((m) => done.has(m.id)).length,
      waiting: asked.filter((m) => !done.has(m.id)).map((m) => ({ id: m.id, fullName: m.fullName })),
    };
  });
}

// For the person page: what they were asked to accept, for someone tracking one of their committees.
export async function personPolicies(viewer: Actor, personId: number, now = new Date()) {
  const grants = await currentRoles(personId, now);
  if (!grants.some((g) => can(viewer, { action: "policy.track", officeId: g.officeId }))) return null;
  const [policies, accepted] = await Promise.all([
    db().policy.findMany({ where: { retiredAt: null }, select: { id: true, title: true, audience: true, version: true }, orderBy: { createdAt: "asc" } }),
    db().policyAcceptance.findMany({ where: { personId }, select: { policyId: true, version: true, acceptedAt: true } }),
  ]);
  return policies
    .filter((p) => mustAccept(audienceOf(p.audience), grants))
    .map((p) => {
      const mine = accepted.filter((a) => a.policyId === p.id);
      return { id: p.id, title: p.title, acceptedAt: hasAccepted(p, mine.map((a) => a.version)) ? mine.find((a) => a.version === p.version)!.acceptedAt : null };
    });
}
