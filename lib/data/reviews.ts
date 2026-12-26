import "server-only";

import { type Actor, can, Forbidden } from "@/lib/access/policy";
import { type GrowthAccess, reviewsCommittee } from "@/lib/data/growth";
import { currentMembers, currentRoles } from "@/lib/data/members";
import { db } from "@/lib/db";
import { officeLabel, termOf } from "@/lib/format";
import type { ReviewKind, ReviewSide } from "@/lib/generated/prisma/enums";
import type { ReviewPartInput } from "@/lib/growth/inputs";
import { rank, topGrant } from "@/lib/growth/rules";

export type Stage = "none" | "self" | "leader" | "both" | "discussed";

export function stageOf(parts: { side: ReviewSide }[], discussedAt: Date | null): Stage {
  if (discussedAt) return "discussed";
  const self = parts.some((p) => p.side === "SELF");
  const leader = parts.some((p) => p.side === "LEADER");
  return self && leader ? "both" : self ? "self" : leader ? "leader" : "none";
}

const isDuplicate = (error: unknown) => (error as { code?: string })?.code === "P2002";

// Leaders review their own people; the right covers the whole committee.
const reviewsAnyone = (actor: Actor, officeId: number) => reviewsCommittee(actor, officeId) || actor.grants.some((g) => g.officeId === officeId && rank(g) >= 1);

// Committees where the actor reviews someone. LCs first.
export async function reviewOffices(actor: Actor) {
  if (actor.standing !== "current") return [];
  const offices = await db().office.findMany({ select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => reviewsAnyone(actor, o.id))
    .map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) }))
    .sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "LC" ? -1 : 1));
}

// The people the actor reviews in a committee, with this term's goals and reviews.
export async function reviewList(actor: Actor, officeId: number, now = new Date()) {
  if (actor.standing !== "current" || !reviewsAnyone(actor, officeId)) throw new Forbidden();
  const term = termOf(now);
  const people = (await currentMembers(officeId, now)).filter((m) => m.id !== actor.personId && can(actor, { action: "review.write", person: m.role }));
  const ids = people.map((m) => m.id);
  const [goals, reviews] = await Promise.all([
    db().goal.findMany({ where: { personId: { in: ids }, term }, select: { personId: true, status: true } }),
    db().review.findMany({ where: { personId: { in: ids }, term }, select: { id: true, personId: true, kind: true, discussedAt: true, parts: { select: { side: true } } } }),
  ]);
  const review = (personId: number, kind: ReviewKind) => {
    const r = reviews.find((x) => x.personId === personId && x.kind === kind);
    return r ? { id: r.id, stage: stageOf(r.parts, r.discussedAt) } : null;
  };
  return {
    term,
    people: people.map((m) => {
      const mine = goals.filter((g) => g.personId === m.id && g.status !== "DROPPED");
      return { id: m.id, fullName: m.fullName, role: m.role, title: m.title, goals: mine.length, done: mine.filter((g) => g.status === "DONE").length, mid: review(m.id, "MID"), end: review(m.id, "END") };
    }),
  };
}

const roleIn = async (personId: number, officeId: number, now: Date) => topGrant((await currentRoles(personId, now)).filter((g) => g.officeId === officeId));

async function reviewerRole(actor: Actor, personId: number, officeId: number, now: Date) {
  if (personId === actor.personId) return null;
  const role = await roleIn(personId, officeId, now);
  return role && can(actor, { action: "review.write", person: role }) ? role : null;
}

export async function startReview(actor: Actor, personId: number, officeId: number, kind: ReviewKind, now = new Date()): Promise<{ id?: string; error?: string }> {
  if (!(await reviewerRole(actor, personId, officeId, now))) throw new Forbidden();
  try {
    const review = await db().review.create({ data: { personId, officeId, term: termOf(now), kind, startedById: actor.personId }, select: { id: true } });
    return { id: review.id };
  } catch (error) {
    if (isDuplicate(error)) return { error: "This review has already started." };
    throw error;
  }
}

export async function getReview(viewer: Actor, id: string, now = new Date()) {
  const r = await db().review.findUnique({
    where: { id },
    include: {
      person: { select: { id: true, fullName: true } },
      office: { select: { name: true, kind: true } },
      startedBy: { select: { fullName: true } },
      parts: { include: { author: { select: { fullName: true } } } },
    },
  });
  if (!r) return null;
  const self = r.personId === viewer.personId;
  const role = self ? null : await roleIn(r.personId, r.officeId, now);
  const reviewer = role !== null && can(viewer, { action: "review.write", person: role });
  // Reviews of people who have left the committee stay readable to whoever reviews it now.
  if (!self && !reviewer && (role !== null || !reviewsCommittee(viewer, r.officeId))) throw new Forbidden();
  const goals = await db().goal.findMany({ where: { personId: r.personId, term: r.term }, orderBy: { createdAt: "asc" } });
  const open = r.discussedAt === null;
  const selfPart = r.parts.find((p) => p.side === "SELF") ?? null;
  const leaderPart = r.parts.find((p) => p.side === "LEADER") ?? null;
  return {
    id: r.id,
    kind: r.kind,
    term: r.term,
    person: r.person,
    office: officeLabel(r.office),
    startedBy: r.startedBy?.fullName ?? null,
    startedAt: r.startedAt,
    discussedAt: r.discussedAt,
    stage: stageOf(r.parts, r.discussedAt),
    goals,
    selfPart,
    leaderPart,
    self,
    canWriteSelf: self && open,
    canWriteLeader: reviewer && open,
    canDiscuss: open && selfPart !== null && leaderPart !== null && (self || reviewer),
    canDelete: reviewer && r.parts.length === 0,
  };
}

async function openReview(actor: Actor, id: string, now: Date) {
  const r = await db().review.findUnique({ where: { id }, select: { personId: true, officeId: true, discussedAt: true, parts: { select: { side: true } } } });
  if (!r || r.discussedAt) throw new Forbidden();
  const self = r.personId === actor.personId;
  const reviewer = !self && (await reviewerRole(actor, r.personId, r.officeId, now)) !== null;
  return { ...r, self, reviewer };
}

// Saving shares it: the other side sees it straight away.
export async function saveReviewPart(actor: Actor, id: string, side: ReviewSide, input: ReviewPartInput, now = new Date()): Promise<void> {
  const r = await openReview(actor, id, now);
  if (side === "SELF" ? !r.self : !r.reviewer) throw new Forbidden();
  const data = { ...input, nextSteps: side === "LEADER" ? input.nextSteps : null, authorId: actor.personId };
  await db().reviewPart.upsert({ where: { reviewId_side: { reviewId: id, side } }, create: { reviewId: id, side, ...data }, update: data });
}

export async function markDiscussed(actor: Actor, id: string, now = new Date()): Promise<void> {
  const r = await openReview(actor, id, now);
  if (!(r.self || r.reviewer) || r.parts.length < 2) throw new Forbidden();
  await db().review.updateMany({ where: { id, discussedAt: null }, data: { discussedAt: now } });
}

export async function deleteReview(actor: Actor, id: string, now = new Date()): Promise<void> {
  const r = await openReview(actor, id, now);
  if (!r.reviewer || r.parts.length > 0) throw new Forbidden();
  await db().review.delete({ where: { id } });
}

// Every review of someone, newest first, for their growth page.
export async function personReviews(access: GrowthAccess, personId: number) {
  if (!access.read) throw new Forbidden();
  const reviews = await db().review.findMany({
    where: { personId },
    select: { id: true, term: true, kind: true, startedAt: true, discussedAt: true, officeId: true, office: { select: { name: true, kind: true } }, parts: { select: { side: true } } },
    orderBy: { startedAt: "desc" },
  });
  return reviews.map((r) => ({ id: r.id, term: r.term, kind: r.kind, startedAt: r.startedAt, office: officeLabel(r.office), stage: stageOf(r.parts, r.discussedAt) }));
}

// Home: reviews of me still open, and ones I started that need my part.
export async function reviewCards(actor: Actor) {
  const [mine, started] = await Promise.all([
    db().review.findMany({
      where: { personId: actor.personId, discussedAt: null },
      select: { id: true, kind: true, startedBy: { select: { fullName: true } }, parts: { select: { side: true } } },
      orderBy: { startedAt: "asc" },
    }),
    actor.standing === "current"
      ? db().review.findMany({
          where: { startedById: actor.personId, discussedAt: null, parts: { none: { side: "LEADER" } } },
          select: { id: true, kind: true, person: { select: { fullName: true } } },
          orderBy: { startedAt: "asc" },
        })
      : [],
  ]);
  return {
    mine: mine.map((r) => ({ id: r.id, kind: r.kind, by: r.startedBy?.fullName ?? null, stage: stageOf(r.parts, null) })),
    toFinish: started.map((r) => ({ id: r.id, kind: r.kind, fullName: r.person.fullName })),
  };
}
