import "server-only";

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { log } from "@/lib/log";
import { createRateLimiter } from "@/lib/security/rate-limit";

const LIMIT = 20; // a shared campus network can send several
const WINDOW_MS = 10 * 60 * 1000;

export async function allowApplication(ip: string): Promise<boolean> {
  const secret = env().SESSION_SECRET;
  try {
    if (!secret) throw new Error("SESSION_SECRET is not set");
    return (await createRateLimiter(db(), secret)(`apply:${ip}`, LIMIT, WINDOW_MS)).allowed;
  } catch (error) {
    // Applications go to Google Sheets, so a database problem shouldn't stop them.
    log.warn("apply.rate_limit_unavailable", { error });
    return true;
  }
}
