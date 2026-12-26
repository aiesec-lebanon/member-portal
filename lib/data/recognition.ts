import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, directoryScope, Forbidden } from "@/lib/access/policy";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { AiesecValue } from "@/lib/generated/prisma/enums";

const DAY = 86_400_000;
const mcMember = (actor: Actor) => actor.standing === "current" && actor.grants.some((g) => g.officeId === MC_OFFICE_ID);
const myOffices = (actor: Actor) => (actor.standing === "current" ? [...new Set(actor.grants.map((g) => g.officeId))] : []);

// Current members the actor can recognise, by committee: their own committees, or every one for MC members.
export async function recognisable(actor: Actor, now = new Date()) {
  if (actor.standing !== "current") return [];
  const offices = await db().office.findMany({
    where: mcMember(actor) ? {} : { id: { in: myOffices(actor) } },
    select: { id: true, name: true, kind: true },
  });
  const groups = await Promise.all(
    offices.map(async (o) => ({
      officeId: o.id,
      kind: o.kind,
      label: officeLabel(o),
      people: (await currentMembers(o.id, now)).filter((m) => m.id !== actor.personId).map((m) => ({ id: m.id, fullName: m.fullName })),
    })),
  );
  return groups
    .filter((g) => g.people.length)
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

export async function giveRecognition(actor: Actor, input: { receiverId: number; value: AiesecValue; message: string }, now = new Date()) {
  const groups = await recognisable(actor, now);
  const theirs = groups.filter((g) => g.people.some((p) => p.id === input.receiverId));
  if (!theirs.length) throw new Forbidden();
  // Shown in a committee they share, else the receiver's own (an LC before the MC).
  const shared = theirs.find((g) => myOffices(actor).includes(g.officeId));
  const officeId = (shared ?? theirs[0]).officeId;
  await db().recognition.create({ data: { giverId: actor.personId, receiverId: input.receiverId, officeId, value: input.value, message: input.message } });
}

const SELECT = {
  id: true,
  value: true,
  message: true,
  createdAt: true,
  officeId: true,
  giverId: true,
  receiverId: true,
  giver: { select: { fullName: true } },
  receiver: { select: { fullName: true } },
} as const;

type Row = { id: string; value: AiesecValue; message: string; createdAt: Date; officeId: number; giverId: number; receiverId: number; giver: { fullName: string }; receiver: { fullName: string } };

const shape = (actor: Actor) => (r: Row) => ({
  id: r.id,
  value: r.value,
  message: r.message,
  createdAt: r.createdAt,
  giverId: r.giverId,
  receiverId: r.receiverId,
  giver: r.giver.fullName,
  receiver: r.receiver.fullName,
  canDelete: r.giverId === actor.personId || r.receiverId === actor.personId,
});

// Recent recognition in the actor's committees, plus any they gave or got.
export async function recognitionWall(actor: Actor) {
  if (actor.standing !== "current") return [];
  const rows = await db().recognition.findMany({
    where: { OR: [{ officeId: { in: myOffices(actor) } }, { giverId: actor.personId }, { receiverId: actor.personId }] },
    select: SELECT,
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  return rows.map(shape(actor));
}

export async function recentlyRecognised(actor: Actor, now = new Date()) {
  const rows = await db().recognition.findMany({
    where: { receiverId: actor.personId, createdAt: { gte: new Date(now.getTime() - 14 * DAY) } },
    select: SELECT,
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  return rows.map(shape(actor));
}

// On a person's page: what the viewer's committees, or their directory, can see.
export async function personRecognition(viewer: Actor, personId: number) {
  const scope = directoryScope(viewer);
  const rows = await db().recognition.findMany({ where: { receiverId: personId }, select: SELECT, orderBy: { createdAt: "desc" }, take: 30 });
  return rows
    .filter(
      (r) =>
        r.receiverId === viewer.personId ||
        r.giverId === viewer.personId ||
        myOffices(viewer).includes(r.officeId) ||
        scope === "all" ||
        scope.includes(r.officeId),
    )
    .map(shape(viewer));
}

export async function deleteRecognition(actor: Actor, id: string) {
  const r = await db().recognition.findUnique({ where: { id }, select: { giverId: true, receiverId: true } });
  if (!r || (r.giverId !== actor.personId && r.receiverId !== actor.personId)) throw new Forbidden();
  await db().recognition.delete({ where: { id } });
}
