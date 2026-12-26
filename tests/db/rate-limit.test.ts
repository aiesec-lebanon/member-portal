import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRateLimiter } from "@/lib/security/rate-limit";

import { testDatabase } from "../db";

let t: Awaited<ReturnType<typeof testDatabase>>;
let hit: ReturnType<typeof createRateLimiter>;
const MINUTE = 60_000;
const start = new Date("2026-12-11T10:00:00Z");

beforeAll(async () => {
  t = await testDatabase();
  hit = createRateLimiter(t.prisma, "test-secret");
});

afterAll(async () => {
  await t.stop();
});

describe("rate limiter", () => {
  it("allows up to the limit in a window, then refuses", async () => {
    const results = [];
    for (let i = 0; i < 3; i++) results.push(await hit("ip:203.0.113.7", 2, MINUTE, start));
    expect(results.map((r) => r.allowed)).toEqual([true, true, false]);
    expect(results[2].retryAfterSeconds).toBe(60);
  });

  it("counts keys separately", async () => {
    expect((await hit("ip:203.0.113.8", 2, MINUTE, start)).allowed).toBe(true);
  });

  it("starts again in the next window", async () => {
    expect((await hit("ip:203.0.113.7", 2, MINUTE, new Date(start.getTime() + MINUTE))).allowed).toBe(true);
  });

  it("never stores the raw key", async () => {
    const rows = await t.prisma.rateLimit.findMany();
    expect(rows.some((r) => r.keyHash.includes("203.0.113"))).toBe(false);
  });

  it("counts concurrent hits exactly", async () => {
    const at = new Date(start.getTime() + 10 * MINUTE);
    const results = await Promise.all(Array.from({ length: 10 }, () => hit("ip:198.51.100.1", 5, MINUTE, at)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });
});
