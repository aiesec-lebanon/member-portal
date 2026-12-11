import { createHash, randomBytes } from "node:crypto";

import type { PrismaClient } from "@/lib/generated/prisma/client";

type Db = Pick<PrismaClient, "session">;

export const SESSION_COOKIE = "__Host-session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const ADMIN_IDLE_MS = 30 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 1000;

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

// The cookie holds the token; the database only ever sees its hash.
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(prisma: Db, personId: number, now = new Date()) {
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await prisma.session.create({ data: { idHash: hashToken(token), personId, createdAt: now, lastSeenAt: now, expiresAt } });
  return { token, expiresAt };
}

export type ActiveSession = { personId: number; expiresAt: Date; idleMs: number };

export async function findSession(prisma: Db, token: string | undefined, now = new Date()): Promise<ActiveSession | null> {
  if (!token) return null;
  const idHash = hashToken(token);
  const session = await prisma.session.findUnique({ where: { idHash } });
  if (!session || session.revokedAt || session.expiresAt <= now) return null;

  const idleMs = now.getTime() - session.lastSeenAt.getTime();
  if (idleMs > TOUCH_EVERY_MS) await prisma.session.update({ where: { idHash }, data: { lastSeenAt: now } });
  return { personId: session.personId, expiresAt: session.expiresAt, idleMs };
}

export async function revokeSession(prisma: Db, token: string | undefined, now = new Date()): Promise<void> {
  if (!token) return;
  await prisma.session.updateMany({ where: { idHash: hashToken(token), revokedAt: null }, data: { revokedAt: now } });
}

export async function revokePersonSessions(prisma: Db, personIds: number[], now = new Date()): Promise<number> {
  const { count } = await prisma.session.updateMany({ where: { personId: { in: personIds }, revokedAt: null }, data: { revokedAt: now } });
  return count;
}
