import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { GET, HEAD } from "@/app/api/health/route";
import { checkHealth } from "@/lib/data/health";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));
vi.mock("@/lib/env", () => ({ env: () => ({ AIESEC_AUTH_URL: "https://auth.test/oauth/" }) }));
// The route's one-minute cache needs Next's server; here each call checks again.
vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-12T09:00:00Z");
const answers = (status: number) => vi.fn<typeof fetch>(async () => new Response(null, { status }));
const refused = () => Promise.reject(new Error("connection refused"));
const broken = { syncRun: { findMany: refused, findFirst: refused } } as unknown as PrismaClient;

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.syncRun.createMany({
    data: [
      { startedAt: new Date("2026-12-11T01:17:00Z"), finishedAt: new Date("2026-12-11T01:19:00Z"), status: "SUCCEEDED" },
      { startedAt: new Date("2026-12-12T01:17:00Z"), finishedAt: new Date("2026-12-12T01:19:00Z"), status: "SUCCEEDED" },
    ],
  });
});

afterAll(async () => {
  await t.stop();
});

describe("checkHealth", () => {
  it("reports each part working, the last update and the last 14 days", async () => {
    const fetchFn = answers(400);
    const health = await checkHealth(now, fetchFn);
    expect(health).toMatchObject({ checkedAt: now.toISOString(), database: "ok", signIn: "ok", updates: "ok", lastUpdate: "2026-12-12T01:19:00.000Z" });
    expect(health.days.slice(-3).map((d) => d.outcome)).toEqual(["missed", "updated", "updated"]);
    expect(fetchFn).toHaveBeenCalledWith("https://auth.test/oauth/authorize", expect.objectContaining({ method: "HEAD", redirect: "manual" }));
  });

  it("calls sign-in down when AIESEC fails or doesn't answer", async () => {
    expect((await checkHealth(now, answers(503))).signIn).toBe("down");
    const offline = vi.fn<typeof fetch>(async () => Promise.reject(new TypeError("fetch failed")));
    expect((await checkHealth(now, offline)).signIn).toBe("down");
  });

  it("reports a failed update without its error", async () => {
    await t.prisma.syncRun.create({ data: { startedAt: new Date("2026-12-12T07:00:00Z"), finishedAt: new Date("2026-12-12T07:00:05Z"), status: "FAILED", errorCode: "officePositions" } });
    const health = await checkHealth(now, answers(200));
    expect(health.updates).toBe("failed");
    expect(health.days.at(-1)?.outcome).toBe("updated");
    expect(JSON.stringify(health)).not.toMatch(/officePositions|auth\.test/);
  });

  it("calls the database down when it fails, and checks nothing that needs it", async () => {
    holder.prisma = broken;
    try {
      expect(await checkHealth(now, answers(200))).toEqual({ checkedAt: now.toISOString(), database: "down", signIn: "ok", updates: "unknown", lastUpdate: null, days: [] });
    } finally {
      holder.prisma = t.prisma;
    }
  });

  it("gives up on a database that doesn't answer within 3 seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const hangs = () => new Promise(() => {});
    holder.prisma = { syncRun: { findMany: hangs, findFirst: hangs } } as unknown as PrismaClient;
    try {
      const pending = checkHealth(now, answers(200));
      await vi.advanceTimersByTimeAsync(2_999);
      let settled = false;
      void pending.then(() => (settled = true));
      await Promise.resolve();
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect((await pending).database).toBe("down");
    } finally {
      vi.useRealTimers();
      holder.prisma = t.prisma;
    }
  });
});

describe("/api/health", () => {
  it("answers 200 with each check while the database works, without caching", async () => {
    vi.stubGlobal("fetch", answers(302));
    try {
      const response = await GET();
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toMatchObject({ status: "degraded", checks: { database: "ok", signIn: "ok", memberUpdates: "failed" } });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("answers 503 when the database is down, to GET and HEAD", async () => {
    vi.stubGlobal("fetch", answers(200));
    holder.prisma = broken;
    try {
      const response = await GET();
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ status: "down", checks: { database: "down" } });
      const head = await HEAD();
      expect(head.status).toBe(503);
      expect(await head.text()).toBe("");
    } finally {
      holder.prisma = t.prisma;
      vi.unstubAllGlobals();
    }
  });
});
