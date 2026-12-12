import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, Forbidden, can } from "@/lib/access/policy";
import type { ConcernInput } from "@/lib/compliance/inputs";
import { concernOffices } from "@/lib/compliance/rules";
import { CONCERNS_PER_DAY, type CaseOutcome } from "@/lib/compliance/values";
import { recordAudit } from "@/lib/data/audit";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { Prisma } from "@/lib/generated/prisma/client";
import { beirutDay, officeLabel } from "@/lib/format";
import { createRateLimiter } from "@/lib/security/rate-limit";

const DAY_MS = 86_400_000;

type Guarded = { officeId: number; kind: string; people: { personId: number }[] };
const opens = (actor: Actor, c: Guarded) =>
  can(actor, { action: "case.handle", officeId: c.officeId, personalData: c.kind === "PERSONAL_DATA", linked: c.people.map((p) => p.personId) });

// Cases the actor may list: their committees' cases, and personal data concerns for the DPO. Linked people are dropped after.
function scopeWhere(actor: Actor): Prisma.CaseWhereInput {
  const scope = actor.standing === "current" ? (actor.rights?.cases ?? []) : [];
  const dpo = actor.standing === "current" && actor.grants.some((g) => g.tier === "DPO");
  const unlinked: Prisma.CaseWhereInput = { people: { none: { personId: actor.personId } } };
  if (scope === "all") return unlinked;
  const or: Prisma.CaseWhereInput[] = [];
  if (scope.length) or.push({ officeId: { in: scope } });
  if (dpo) or.push({ kind: "PERSONAL_DATA" });
  return or.length ? { ...unlinked, OR: or } : { id: { in: [] } };
}

export const handlesCases = (actor: Actor) =>
  actor.standing === "current" && (actor.rights?.cases === "all" || (actor.rights?.cases?.length ?? 0) > 0 || actor.grants.some((g) => g.tier === "DPO"));

// The LCs this person has been in, then the MC on its own.
export async function concernDestinations(actor: Actor) {
  const positions = await db().position.findMany({ where: { personId: actor.personId }, select: { officeId: true } });
  const ids = concernOffices(positions.map((p) => p.officeId), MC_OFFICE_ID);
  const offices = await db().office.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, kind: true } });
  return ids.flatMap((id) => {
    const office = offices.find((o) => o.id === id);
    return office ? [{ id, kind: office.kind, label: officeLabel(office) }] : [];
  });
}

export async function allowConcern(actor: Actor, now = new Date()): Promise<boolean> {
  const secret = env().SESSION_SECRET;
  if (!secret) return false;
  return (await createRateLimiter(db(), secret)(`concern:${actor.personId}`, CONCERNS_PER_DAY, DAY_MS, now)).allowed;
}

// An anonymous concern keeps no link to its sender: no reporter, no audit row, only the day.
export async function raiseConcern(actor: Actor, input: ConcernInput, now = new Date()) {
  const { anonymous, happenedOn, ...fields } = input;
  return db().$transaction(async (tx) => {
    const created = await tx.case.create({
      data: { ...fields, happenedOn: happenedOn ? new Date(happenedOn) : null, anonymous, reporterId: anonymous ? null : actor.personId, raisedOn: beirutDay(now) },
      select: { id: true },
    });
    if (!anonymous) await recordAudit(tx, { actorPersonId: actor.personId, action: "case.raise", targetType: "case", targetId: created.id });
    return created.id;
  });
}

// What the sender sees: what they wrote and how far it got, never notes or outcomes.
export async function myConcerns(actor: Actor) {
  return db().case.findMany({
    where: { reporterId: actor.personId },
    select: { id: true, kind: true, what: true, raisedOn: true, status: true, office: { select: { name: true, kind: true } } },
    orderBy: { raisedOn: "desc" },
  });
}

export async function listCases(actor: Actor, status: "OPEN" | "ACTIVE" | "CLOSED") {
  const rows = await db().case.findMany({
    where: { ...scopeWhere(actor), status },
    select: { id: true, kind: true, raisedOn: true, status: true, closedAt: true, office: { select: { name: true, kind: true } }, handler: { select: { fullName: true } } },
    orderBy: status === "CLOSED" ? { closedAt: "desc" } : { raisedOn: "asc" },
    take: 200,
  });
  return rows.map(({ office, handler, ...c }) => ({ ...c, office: officeLabel(office), handler: handler?.fullName ?? null }));
}

export async function caseCounts(actor: Actor) {
  const groups = await db().case.groupBy({ by: ["status"], where: scopeWhere(actor), _count: true });
  const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  return { OPEN: count("OPEN"), ACTIVE: count("ACTIVE"), CLOSED: count("CLOSED") };
}

export async function newConcerns(actor: Actor) {
  if (!handlesCases(actor)) return 0;
  return db().case.count({ where: { ...scopeWhere(actor), status: "OPEN" } });
}

async function guarded(actor: Actor, id: string) {
  const found = await db().case.findUnique({ where: { id }, select: { id: true, officeId: true, kind: true, status: true, handlerId: true, people: { select: { personId: true } } } });
  if (!found || !opens(actor, found)) throw new Forbidden();
  return found;
}

// Every read is logged, with the case id only.
export async function getCase(actor: Actor, id: string) {
  await guarded(actor, id);
  const found = await db().case.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      officeId: true,
      kind: true,
      what: true,
      happenedOn: true,
      involved: true,
      anonymous: true,
      raisedOn: true,
      status: true,
      outcome: true,
      summary: true,
      closedAt: true,
      office: { select: { name: true, kind: true } },
      reporter: { select: { id: true, fullName: true } },
      handler: { select: { id: true, fullName: true } },
      people: { select: { person: { select: { id: true, fullName: true } } }, orderBy: { person: { fullName: "asc" } } },
      events: { select: { id: true, kind: true, body: true, outcome: true, at: true, by: { select: { fullName: true } } }, orderBy: { at: "asc" } },
    },
  });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "case.open", targetType: "case", targetId: id });
  const { office, people, events, ...rest } = found;
  return {
    ...rest,
    office: officeLabel(office),
    onMc: found.officeId === MC_OFFICE_ID,
    people: people.map((p) => p.person),
    events: events.map(({ by, ...e }) => ({ ...e, by: by?.fullName ?? null })),
    canDelete: found.status === "CLOSED" && actor.rights?.cases === "all",
  };
}

// Current members a handler can link: the case's committee, or every committee for the MC.
export async function linkablePeople(actor: Actor, id: string, now = new Date()) {
  const c = await guarded(actor, id);
  const offices = await db().office.findMany({
    where: c.officeId === MC_OFFICE_ID ? {} : { id: c.officeId },
    select: { id: true, name: true, kind: true },
  });
  const linked = new Set([...c.people.map((p) => p.personId), actor.personId]);
  const groups = await Promise.all(
    offices.map(async (o) => ({ label: officeLabel(o), kind: o.kind, people: (await currentMembers(o.id, now)).filter((m) => !linked.has(m.id)).map((m) => ({ id: m.id, fullName: m.fullName })) })),
  );
  return groups.filter((g) => g.people.length).sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "MC" ? -1 : 1));
}

type CaseAction = "case.note" | "case.take" | "case.move" | "case.close" | "case.reopen" | "case.link" | "case.unlink";

async function change(actor: Actor, id: string, action: CaseAction, write: (tx: Prisma.TransactionClient) => Promise<unknown>, meta?: Record<string, number>) {
  await db().$transaction(async (tx) => {
    await write(tx);
    await recordAudit(tx, { actorPersonId: actor.personId, action, targetType: "case", targetId: id, meta });
  });
}

export async function addCaseNote(actor: Actor, id: string, body: string) {
  await guarded(actor, id);
  await change(actor, id, "case.note", (tx) => tx.caseEvent.create({ data: { caseId: id, kind: "NOTE", body, byId: actor.personId } }));
}

export async function takeCase(actor: Actor, id: string) {
  const c = await guarded(actor, id);
  if (c.status === "CLOSED" || c.handlerId === actor.personId) return;
  await change(actor, id, "case.take", async (tx) => {
    await tx.case.update({ where: { id }, data: { status: "ACTIVE", handlerId: actor.personId } });
    await tx.caseEvent.create({ data: { caseId: id, kind: "TAKEN", byId: actor.personId } });
  });
}

// Handlers in the LC lose the case; the MC's handlers take over.
export async function moveCaseToMc(actor: Actor, id: string) {
  const c = await guarded(actor, id);
  if (c.officeId === MC_OFFICE_ID || c.status === "CLOSED") return;
  await change(actor, id, "case.move", async (tx) => {
    await tx.case.update({ where: { id }, data: { officeId: MC_OFFICE_ID, status: "OPEN", handlerId: null } });
    await tx.caseEvent.create({ data: { caseId: id, kind: "MOVED", byId: actor.personId } });
  });
}

export async function closeCase(actor: Actor, id: string, input: { outcome: CaseOutcome; summary: string }, now = new Date()) {
  const c = await guarded(actor, id);
  if (c.status === "CLOSED") return;
  await change(actor, id, "case.close", async (tx) => {
    await tx.case.update({ where: { id }, data: { status: "CLOSED", outcome: input.outcome, summary: input.summary, closedAt: now, handlerId: c.handlerId ?? actor.personId } });
    await tx.caseEvent.create({ data: { caseId: id, kind: "CLOSED", outcome: input.outcome, body: input.summary, byId: actor.personId } });
  });
}

export async function reopenCase(actor: Actor, id: string) {
  const c = await guarded(actor, id);
  if (c.status !== "CLOSED") return;
  await change(actor, id, "case.reopen", async (tx) => {
    await tx.case.update({ where: { id }, data: { status: "ACTIVE", outcome: null, summary: null, closedAt: null, handlerId: c.handlerId ?? actor.personId } });
    await tx.caseEvent.create({ data: { caseId: id, kind: "REOPENED", byId: actor.personId } });
  });
}

// Linking someone locks them out of the case, so nobody links themselves.
export async function linkPerson(actor: Actor, id: string, personId: number) {
  await guarded(actor, id);
  if (personId === actor.personId) throw new Forbidden();
  await change(actor, id, "case.link", (tx) => tx.casePerson.createMany({ data: [{ caseId: id, personId }], skipDuplicates: true }), { personId });
}

export async function unlinkPerson(actor: Actor, id: string, personId: number) {
  await guarded(actor, id);
  await change(actor, id, "case.unlink", (tx) => tx.casePerson.deleteMany({ where: { caseId: id, personId } }), { personId });
}

export async function deleteCase(actor: Actor, id: string) {
  const c = await guarded(actor, id);
  if (c.status !== "CLOSED" || actor.rights?.cases !== "all") throw new Forbidden();
  await db().$transaction(async (tx) => {
    await tx.case.delete({ where: { id } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "case.delete", targetType: "case", targetId: id });
  });
}

// For the person page: cases about them that the viewer may open.
export async function personCases(viewer: Actor, personId: number) {
  if (!handlesCases(viewer) || personId === viewer.personId) return null;
  const rows = await db().case.findMany({
    where: { AND: [scopeWhere(viewer), { people: { some: { personId } } }] },
    select: { id: true, kind: true, status: true, raisedOn: true },
    orderBy: { raisedOn: "desc" },
  });
  return rows;
}

