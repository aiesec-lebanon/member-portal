import "server-only";

import type { Actor } from "@/lib/access/policy";
import { eventFacts } from "@/lib/data/events";
import { lifetimeHours } from "@/lib/data/hours";
import { db } from "@/lib/db";
import { newLetterCode } from "@/lib/engagement/letters";
import { env } from "@/lib/env";
import { officeLabel } from "@/lib/format";
import { log } from "@/lib/log";
import { createRateLimiter } from "@/lib/security/rate-limit";

export type LetterSnapshot = {
  fullName: string;
  roles: { title: string; committee: string; from: string | null; to: string | null }[];
  hours: number;
  // Letters issued before events were recorded have neither.
  events?: number;
  led?: { title: string; committee: string; from: string; to: string; part: "ORGANISED" | "FACILITATED" }[];
};

const LED_SHOWN = 10;

const iso = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

// Roles oldest first; a role still running has no end date.
async function snapshotOf(personId: number, now: Date): Promise<LetterSnapshot> {
  const [person, life, events] = await Promise.all([
    db().person.findUniqueOrThrow({
      where: { id: personId },
      select: {
        fullName: true,
        positions: { select: { title: true, startsOn: true, endsOn: true, office: { select: { name: true, kind: true } } }, orderBy: { startsOn: "asc" } },
      },
    }),
    lifetimeHours(personId),
    eventFacts(personId),
  ]);
  return {
    fullName: person.fullName,
    roles: person.positions.map((p) => ({ title: p.title, committee: officeLabel(p.office), from: iso(p.startsOn), to: p.endsOn && p.endsOn <= now ? iso(p.endsOn) : null })),
    hours: life.hours,
    events: events.total,
    led: events.led.slice(0, LED_SHOWN).map((e) => ({ title: e.title, committee: e.committee, from: e.startsAt.toISOString(), to: e.endsAt.toISOString(), part: e.part as "ORGANISED" | "FACILITATED" })),
  };
}

export async function letterPreview(actor: Actor, now = new Date()) {
  return snapshotOf(actor.personId, now);
}

export async function issueLetter(actor: Actor, now = new Date()): Promise<string> {
  const snapshot = await snapshotOf(actor.personId, now);
  const code = newLetterCode();
  await db().letter.create({ data: { code, personId: actor.personId, issuedAt: now, snapshot } });
  return code;
}

export async function myLetter(actor: Actor, code: string) {
  const letter = await db().letter.findUnique({ where: { code } });
  if (!letter || letter.personId !== actor.personId) return null;
  return { code: letter.code, issuedAt: letter.issuedAt, snapshot: letter.snapshot as LetterSnapshot };
}

export async function myLetters(actor: Actor) {
  return db().letter.findMany({ where: { personId: actor.personId }, select: { code: true, issuedAt: true }, orderBy: { issuedAt: "desc" } });
}

const LIMIT = 30;
const WINDOW_MS = 10 * 60 * 1000;

export async function allowVerify(ip: string): Promise<boolean> {
  const secret = env().SESSION_SECRET;
  try {
    if (!secret) throw new Error("SESSION_SECRET is not set");
    return (await createRateLimiter(db(), secret)(`verify:${ip}`, LIMIT, WINDOW_MS)).allowed;
  } catch (error) {
    log.warn("verify.rate_limit_unavailable", { error });
    return false;
  }
}

// Public: whoever holds the code sees the name, roles and issue date as the letter gave them.
export async function verifyLetter(code: string) {
  const letter = await db().letter.findUnique({ where: { code }, select: { issuedAt: true, snapshot: true } });
  if (!letter) return null;
  const { fullName, roles } = letter.snapshot as LetterSnapshot;
  return { issuedAt: letter.issuedAt, fullName, roles };
}
