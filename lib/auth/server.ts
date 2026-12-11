import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import type { Actor } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import { resolveAccess } from "@/lib/access/roles";
import { exchangeCode, type OAuthConfig } from "@/lib/auth/oauth";
import { ADMIN_IDLE_MS, findSession, revokeSession, SESSION_COOKIE } from "@/lib/auth/session";
import { signIn } from "@/lib/auth/sign-in";
import { storedPositions } from "@/lib/data/people";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { gis } from "@/lib/gis/client";
import { createRateLimiter } from "@/lib/security/rate-limit";

const SIGN_IN_LIMIT = 20;
const SIGN_IN_WINDOW_MS = 10 * 60 * 1000;

export function oauthConfig(): OAuthConfig {
  const e = env();
  if (!e.AIESEC_CLIENT_ID || !e.AIESEC_CLIENT_SECRET || !e.AIESEC_REDIRECT_URI) throw new Error("AIESEC sign-in is not configured");
  return {
    authUrl: e.AIESEC_AUTH_URL,
    clientId: e.AIESEC_CLIENT_ID,
    clientSecret: e.AIESEC_CLIENT_SECRET,
    redirectUri: e.AIESEC_REDIRECT_URI,
    pkce: e.OAUTH_PKCE,
  };
}

// __Host- cookies must be Secure with Path=/, including when they are cleared.
export function cookieOptions(maxAgeSeconds: number) {
  return { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: maxAgeSeconds };
}

export async function allowSignInAttempt(ip: string): Promise<boolean> {
  const secret = env().SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  const { allowed } = await createRateLimiter(db(), secret)(`signin:${ip}`, SIGN_IN_LIMIT, SIGN_IN_WINDOW_MS);
  return allowed;
}

export async function signInWithCode(code: string, verifier?: string) {
  const token = await exchangeCode(oauthConfig(), code, verifier);
  return signIn(db(), gis(), token);
}

export type SignedIn = Actor & { idleMs: number };

export const getActor = cache(async (): Promise<SignedIn | null> => {
  const session = await findSession(db(), (await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const [positions, rules, matrix] = await Promise.all([
    storedPositions(db(), session.personId),
    db().roleRule.findMany({ where: { active: true } }),
    db().accessRight.findMany(),
  ]);
  const { standing, grants } = resolveAccess(positions, rules, new Date());
  if (standing === "none") return null;
  return { personId: session.personId, standing, grants, rights: resolveRights(grants, matrix), idleMs: session.idleMs };
});

// Admin areas also need activity in the last 30 minutes.
export async function requireActor({ admin = false } = {}): Promise<SignedIn> {
  const actor = await getActor();
  if (!actor) redirect("/signin");
  if (admin && actor.idleMs > ADMIN_IDLE_MS) redirect("/signin?reason=idle");
  return actor;
}

// Call from a Server Action, which carries Next's same-origin check.
export async function signOut(): Promise<void> {
  const store = await cookies();
  await revokeSession(db(), store.get(SESSION_COOKIE)?.value);
  store.set(SESSION_COOKIE, "", cookieOptions(0));
}
