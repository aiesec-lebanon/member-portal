import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import type { Grant } from "@/lib/access/roles";
import { listSyncRuns, syncNow } from "@/lib/data/sync";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { runNightly } from "@/lib/jobs/nightly";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const MC = 182;
const now = new Date("2026-12-12T09:00:00Z");
const g = (tier: Grant["tier"], fn: string | null = null): Grant => ({ tier, officeId: MC, function: fn });
const admin: Actor = { personId: 1, standing: "current", grants: [g("MEMBER", "Information Management"), g("PLATFORM_ADMIN")] };
const member: Actor = { personId: 2, standing: "current", grants: [g("MEMBER", "Marketing")] };
const noGis = { childOffices: async () => ({ offices: [], totalPages: 1 }), officePositions: async () => ({ positions: [], totalPages: 1 }) };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES (182, 'AIESEC in Lebanon', 'MC', NULL, now())`);
  for (const [id, name] of [
    [1, "Dana Mansour"],
    [2, "Tala Saab"],
  ] as const) {
    await t.prisma.person.create({ data: { id, fullName: name } });
  }
});

afterAll(async () => {
  await t.stop();
});

describe("member sync", () => {
  it("is for admins only", async () => {
    await expect(listSyncRuns(member)).rejects.toThrow(Forbidden);
    await expect(syncNow(member, async () => ({ ok: true }), now)).rejects.toThrow(Forbidden);
  });

  it("runs the nightly job for the admin who pressed it, and logs it", async () => {
    const result = await syncNow(admin, (by) => runNightly(t.prisma, noGis as never, now, by), now);
    expect(result).toEqual({ ok: true });
    const [latest] = await listSyncRuns(admin);
    expect(latest).toMatchObject({ status: "SUCCEEDED", requestedBy: { fullName: "Dana Mansour" } });
    expect(await t.prisma.auditEvent.count({ where: { action: "sync.run", actorPersonId: 1 } })).toBe(1);
  });

  it("won't start while another run is going", async () => {
    await t.prisma.syncRun.create({ data: { startedAt: new Date(now.getTime() - 60_000) } });
    const run = vi.fn(async () => ({ ok: true }));
    expect(await syncNow(admin, run, now)).toEqual({ blocked: "running" });
    expect(run).not.toHaveBeenCalled();
  });

  it("leaves the schedule's runs without a name", async () => {
    await runNightly(t.prisma, noGis as never, new Date("2026-12-13T01:17:00Z"));
    const [latest] = await listSyncRuns(admin);
    expect(latest.requestedBy).toBeNull();
  });
});
