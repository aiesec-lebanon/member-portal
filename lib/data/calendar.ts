import "server-only";

import { MC_OFFICE_ID } from "@/lib/access/offices";
import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveAccess } from "@/lib/access/roles";
import { recordAudit } from "@/lib/data/audit";
import { storedPositions } from "@/lib/data/people";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { REASONS } from "@/lib/meetings/defaults";
import { feedKey, feedToken, newFeedKey } from "@/lib/meetings/feed";
import { feedIcs } from "@/lib/meetings/ics";

const PAST_DAYS = 60;
const DAY = 86_400_000;

function secret(): string {
  const value = env().SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set");
  return value;
}

// The member's calendar link, or null when they haven't made one.
export async function calendarLink(actor: Actor): Promise<string | null> {
  const site = env().AIESEC_REDIRECT_URI;
  if (actor.standing !== "current" || !site) return null;
  const feed = await db().calendarFeed.findUnique({ where: { personId: actor.personId }, select: { key: true } });
  return feed ? `${new URL(site).origin}/api/calendar/${feedToken(feed.key, secret())}.ics` : null;
}

// A new link replaces the old one, which stops working.
export async function makeCalendarLink(actor: Actor, now = new Date()): Promise<void> {
  if (actor.standing !== "current") throw new Forbidden();
  const key = newFeedKey();
  await db().$transaction(async (tx) => {
    await tx.calendarFeed.upsert({ where: { personId: actor.personId }, create: { personId: actor.personId, key, createdAt: now }, update: { key, createdAt: now } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "calendar.link", at: now });
  });
}

export async function removeCalendarLink(actor: Actor): Promise<void> {
  await db().$transaction(async (tx) => {
    const { count } = await tx.calendarFeed.deleteMany({ where: { personId: actor.personId } });
    if (count) await recordAudit(tx, { actorPersonId: actor.personId, action: "calendar.unlink" });
  });
}

// What a calendar app gets for a link, or null when we didn't make it or it was replaced.
// Someone who no longer holds a position gets an empty calendar, so their app clears it.
export async function calendarFeed(token: string, now = new Date()): Promise<string | null> {
  const key = feedKey(token, secret());
  if (!key) return null;
  const feed = await db().calendarFeed.findUnique({ where: { key }, select: { personId: true, person: { select: { purgedAt: true } } } });
  if (!feed) return null;
  const [positions, rules] = await Promise.all([storedPositions(db(), feed.personId), db().roleRule.findMany({ where: { active: true } })]);
  const access = resolveAccess(positions, rules, now);
  if (feed.person.purgedAt || access.standing !== "current") return feedIcs([], [], now);

  const since = new Date(now.getTime() - PAST_DAYS * DAY);
  const offices = [...new Set([MC_OFFICE_ID, ...access.grants.map((g) => g.officeId)])];
  const [invites, events, away] = await Promise.all([
    db().meetingInvite.findMany({
      where: { personId: feed.personId, meeting: { endsAt: { gte: since } } },
      select: { meeting: { select: { id: true, title: true, startsAt: true, endsAt: true, place: true, link: true, agenda: true, cancelledAt: true } } },
      orderBy: { meeting: { startsAt: "desc" } },
      take: 500,
    }),
    // Events of their committees and the MC, and any they took part in.
    db().event.findMany({
      where: { endsAt: { gte: since }, OR: [{ officeId: { in: offices } }, { attendees: { some: { personId: feed.personId } } }] },
      select: { id: true, title: true, startsAt: true, endsAt: true, place: true, link: true, about: true, cancelledAt: true },
      orderBy: { startsAt: "desc" },
      take: 200,
    }),
    db().awayPeriod.findMany({ where: { personId: feed.personId, endsOn: { gte: since } }, select: { id: true, startsOn: true, endsOn: true, reason: true } }),
  ]);
  return feedIcs(
    [
      ...invites.map(({ meeting: m }) => ({ ...m, link: m.cancelledAt ? null : m.link, cancelled: Boolean(m.cancelledAt) })),
      ...events.map(({ about, ...e }) => ({ ...e, id: `event-${e.id}`, agenda: about, link: e.cancelledAt ? null : e.link, cancelled: Boolean(e.cancelledAt) })),
    ],
    away.map((a) => ({ id: a.id, title: `Away: ${REASONS[a.reason].toLowerCase()}`, startsOn: a.startsOn, endsOn: a.endsOn })),
    now,
  );
}
