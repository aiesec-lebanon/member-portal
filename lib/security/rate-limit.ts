import { createHmac } from "node:crypto";

import type { PrismaClient } from "@/lib/generated/prisma/client";

export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

// Fixed windows in Postgres, shared by every server instance. Keys (often IP addresses) are stored as HMACs.
export function createRateLimiter(prisma: PrismaClient, secret: string) {
  return async function hit(key: string, limit: number, windowMs: number, now = new Date()): Promise<RateLimitResult> {
    const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
    const keyHash = createHmac("sha256", secret).update(key).digest("hex");
    const [row] = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO rate_limits (key_hash, window_start, count) VALUES (${keyHash}, ${windowStart}, 1)
      ON CONFLICT (key_hash, window_start) DO UPDATE SET count = rate_limits.count + 1
      RETURNING count`;
    const retryAfterSeconds = Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000);
    return { allowed: row.count <= limit, retryAfterSeconds };
  };
}
