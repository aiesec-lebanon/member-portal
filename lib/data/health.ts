import "server-only";

import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { beirutDay } from "@/lib/format";
import { dayOutcomes, type Health, HISTORY_DAYS, updatesState } from "@/lib/platform/health";

const DAY = 86_400_000;
const DATABASE_TIMEOUT_MS = 3_000;
const SIGN_IN_TIMEOUT_MS = 4_000;

// The pool waits for a connection without limit, so a stuck database must not hold the page.
async function within<T>(ms: number, work: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work(), new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("timeout")), ms)))]);
  } finally {
    clearTimeout(timer);
  }
}

// AIESEC's sign-in page. Not /oauth/authorize: it answers 500 to any request without a real client.
async function signInUp(fetchFn: typeof fetch): Promise<Health["signIn"]> {
  try {
    const url = `${new URL(env().AIESEC_AUTH_URL).origin}/users/sign_in`;
    const response = await fetchFn(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS) });
    return response.status < 500 ? "ok" : "down";
  } catch {
    return "down";
  }
}

const RUN = { startedAt: true, finishedAt: true, status: true } as const;

async function syncRuns(now: Date) {
  const since = new Date(beirutDay(now).getTime() - HISTORY_DAYS * DAY);
  return Promise.all([
    db().syncRun.findMany({ where: { startedAt: { gte: since } }, select: RUN }),
    db().syncRun.findFirst({ where: { status: "SUCCEEDED" }, orderBy: { startedAt: "desc" }, select: RUN }),
  ]);
}

export async function checkHealth(now = new Date(), fetchFn: typeof fetch = fetch): Promise<Health> {
  const [runs, signIn] = await Promise.all([within(DATABASE_TIMEOUT_MS, () => syncRuns(now)).catch(() => null), signInUp(fetchFn)]);
  const checkedAt = now.toISOString();
  if (!runs) return { checkedAt, database: "down", signIn, updates: "unknown", lastUpdate: null, days: [] };
  const [recent, lastSuccess] = runs;
  const { updates, lastUpdate } = updatesState(recent, lastSuccess, now);
  return { checkedAt, database: "ok", signIn, updates, lastUpdate: lastUpdate?.toISOString() ?? null, days: dayOutcomes(recent, now) };
}

// Checked at most once a minute, however often the page or monitors ask.
export const platformHealth = unstable_cache(() => checkHealth(), ["platform-health"], { revalidate: 60 });
