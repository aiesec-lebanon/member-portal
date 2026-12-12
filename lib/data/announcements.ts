import "server-only";

import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { currentMembers, LEADER_TIERS, norm } from "@/lib/data/members";
import { db } from "@/lib/db";
import type { AnnouncementInput } from "@/lib/engagement/inputs";
import { beirutDay, officeLabel } from "@/lib/format";
import type { Audience } from "@/lib/generated/prisma/enums";

const posts = (actor: Actor, officeId: number) => can(actor, { action: "announce.post", officeId });

// Matched against the roles the reader holds now.
function isForMe(actor: Actor, a: { officeId: number; audience: Audience; team: string | null }) {
  if (actor.standing !== "current") return false;
  const here = actor.grants.filter((g) => g.officeId === a.officeId);
  if (a.audience === "LEADERS") return here.some((g) => LEADER_TIERS.has(g.tier));
  if (a.audience === "TEAM") return here.some((g) => norm(g.function) === norm(a.team));
  return here.length > 0;
}

// Committees the actor may post to. LCs first.
export async function announceOffices(actor: Actor) {
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => posts(actor, o.id))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

export async function announceTeams(actor: Actor, officeId: number, now = new Date()) {
  authorize(actor, { action: "announce.post", officeId });
  const members = await currentMembers(officeId, now);
  return [...new Set(members.flatMap((m) => m.functions))].sort((a, b) => a.localeCompare(b));
}

const SELECT = {
  id: true,
  officeId: true,
  audience: true,
  team: true,
  title: true,
  body: true,
  link: true,
  endsOn: true,
  createdAt: true,
  createdBy: { select: { fullName: true } },
  office: { select: { name: true, kind: true } },
} as const;

// Announcements for the actor, and every one in committees they post to. Active ones first.
export async function listAnnouncements(actor: Actor, now = new Date()) {
  const mine = actor.standing === "current" ? actor.grants.map((g) => g.officeId) : [];
  const offices = [...new Set([...mine, ...(await announceOffices(actor)).map((o) => o.id)])];
  const rows = await db().announcement.findMany({
    where: { officeId: { in: offices } },
    select: SELECT,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const today = beirutDay(now);
  const visible = rows
    .filter((a) => posts(actor, a.officeId) || isForMe(actor, a))
    .map(({ office, createdBy, ...a }) => ({ ...a, committee: officeLabel(office), author: createdBy?.fullName ?? null, canEdit: posts(actor, a.officeId) }));
  return { active: visible.filter((a) => a.endsOn >= today), past: visible.filter((a) => a.endsOn < today) };
}

// The newest active ones meant for the actor, for Home.
export async function myAnnouncements(actor: Actor, now = new Date()) {
  if (actor.standing !== "current") return [];
  const rows = await db().announcement.findMany({
    where: { officeId: { in: actor.grants.map((g) => g.officeId) }, endsOn: { gte: beirutDay(now) } },
    select: SELECT,
    orderBy: { createdAt: "desc" },
  });
  return rows
    .filter((a) => isForMe(actor, a))
    .slice(0, 3)
    .map(({ office, createdBy, ...a }) => ({ ...a, committee: officeLabel(office), author: createdBy?.fullName ?? null }));
}

export async function getAnnouncement(actor: Actor, id: string) {
  const a = await db().announcement.findUnique({ where: { id }, select: SELECT });
  if (!a || !posts(actor, a.officeId)) return null;
  return { ...a, committee: officeLabel(a.office) };
}

export async function createAnnouncement(actor: Actor, officeId: number, input: AnnouncementInput) {
  authorize(actor, { action: "announce.post", officeId });
  const { title, body, link, audience, team, endsOn } = input;
  return db().announcement.create({ data: { officeId, title, body, link, audience, team, endsOn, createdById: actor.personId }, select: { id: true } });
}

async function editable(actor: Actor, id: string) {
  const a = await db().announcement.findUnique({ where: { id }, select: { officeId: true } });
  if (!a) throw new Forbidden();
  authorize(actor, { action: "announce.post", officeId: a.officeId });
}

export async function updateAnnouncement(actor: Actor, id: string, input: AnnouncementInput) {
  await editable(actor, id);
  const { title, body, link, audience, team, endsOn } = input;
  await db().announcement.update({ where: { id }, data: { title, body, link, audience, team, endsOn } });
}

export async function deleteAnnouncement(actor: Actor, id: string) {
  await editable(actor, id);
  await db().announcement.delete({ where: { id } });
}
