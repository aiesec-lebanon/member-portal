import "server-only";

import type { Actor } from "@/lib/access/policy";
import { eventFacts } from "@/lib/data/events";
import { lifetimeHours } from "@/lib/data/hours";
import { db } from "@/lib/db";
import { badgesFor, termsServed } from "@/lib/engagement/badges";

// Callers check the viewer may open the person first.
export async function badgesOf(personId: number, now = new Date()) {
  const [welcomed, life, events, recognised, buddied, interviews, handovers, positions] = await Promise.all([
    db().journey.count({ where: { personId, kind: "ONBOARDING", tasks: { some: { forWhom: "MEMBER" }, none: { forWhom: "MEMBER", doneAt: null } } } }),
    lifetimeHours(personId),
    eventFacts(personId),
    db().recognition.count({ where: { receiverId: personId } }),
    db().journey.count({ where: { buddyId: personId } }),
    db().interview.count({ where: { personId, savedAt: { not: null } } }),
    db().handover.count({ where: { position: { personId } } }),
    db().position.findMany({ where: { personId, startsOn: { not: null } }, select: { startsOn: true, endsOn: true } }),
  ]);
  return badgesFor({
    welcomed: welcomed > 0,
    meetings: life.meetings,
    hours: life.hours,
    events: events.total,
    led: events.led.length,
    recognised,
    buddied: buddied > 0,
    interviews,
    handover: handovers > 0,
    terms: termsServed(positions.map((p) => ({ startsOn: p.startsOn!, endsOn: p.endsOn })), now),
  });
}

// One of your own badges, with the name to put on its post.
export async function myBadge(actor: Actor, key: string, now = new Date()) {
  const badge = (await badgesOf(actor.personId, now)).find((b) => b.key === key);
  if (!badge) return null;
  const person = await db().person.findUnique({ where: { id: actor.personId }, select: { fullName: true } });
  return person ? { badge, name: person.fullName } : null;
}
