import "server-only";

import type { Actor } from "@/lib/access/policy";
import { eventFacts } from "@/lib/data/events";
import { lifetimeHours } from "@/lib/data/hours";
import { db } from "@/lib/db";
import { type BadgeFacts, badgesFor, nextBadges, termsServed } from "@/lib/engagement/badges";

async function badgeFacts(personId: number, now: Date): Promise<BadgeFacts> {
  const [welcomed, life, events, recognised, shoutOuts, buddies, interviews, pulses, goals, learning, reflections, checkIns, tasks, fixes, handovers, positions] =
    await Promise.all([
      db().journey.count({ where: { personId, kind: "ONBOARDING", tasks: { some: { forWhom: "MEMBER" }, none: { forWhom: "MEMBER", doneAt: null } } } }),
      lifetimeHours(personId),
      eventFacts(personId),
      db().recognition.count({ where: { receiverId: personId } }),
      db().recognition.count({ where: { giverId: personId } }),
      db().journey.count({ where: { buddyId: personId } }),
      db().interview.count({ where: { personId, savedAt: { not: null } } }),
      db().pulseResponder.count({ where: { personId } }),
      db().goal.count({ where: { personId, status: "DONE" } }),
      db().learning.count({ where: { personId } }),
      db().reviewPart.count({ where: { side: "SELF", authorId: personId } }),
      db().checkIn.count({ where: { byId: personId } }),
      db().clickUpTask.count({ where: { doneOn: { not: null }, assignees: { some: { user: { personId } } } } }),
      db().bugReport.count({ where: { reporterId: personId, status: "FIXED" } }),
      db().handover.count({ where: { position: { personId } } }),
      db().position.findMany({ where: { personId, startsOn: { not: null } }, select: { startsOn: true, endsOn: true } }),
    ]);
  return {
    welcomed: welcomed > 0,
    meetings: life.meetings,
    hours: life.hours,
    events: events.total,
    led: events.led.length,
    recognised,
    shoutOuts,
    buddies,
    interviews,
    pulses,
    goals,
    learning,
    reflections,
    checkIns,
    tasks,
    fixes,
    handover: handovers > 0,
    terms: termsServed(positions.map((p) => ({ startsOn: p.startsOn!, endsOn: p.endsOn })), now),
  };
}

// Callers check the viewer may open the person first.
export async function badgesOf(personId: number, now = new Date()) {
  return badgesFor(await badgeFacts(personId, now));
}

// Your own badges and the next step of each ladder you can climb.
export async function myBadges(personId: number, now = new Date()) {
  const facts = await badgeFacts(personId, now);
  return { earned: badgesFor(facts), next: nextBadges(facts) };
}

// One of your own badges, with the name to put on its post.
export async function myBadge(actor: Actor, key: string, now = new Date()) {
  const badge = (await badgesOf(actor.personId, now)).find((b) => b.key === key);
  if (!badge) return null;
  const person = await db().person.findUnique({ where: { id: actor.personId }, select: { fullName: true } });
  return person ? { badge, name: person.fullName } : null;
}
