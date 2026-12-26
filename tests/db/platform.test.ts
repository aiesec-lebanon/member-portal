import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import type { Grant } from "@/lib/access/roles";
import { allowBugReport, bugImage, listBugReports, myBugReports, newBugCount, reportBug, setBugStatus } from "@/lib/data/bugs";
import { exportMyData } from "@/lib/data/privacy";
import { listSyncRuns, syncNow } from "@/lib/data/sync";
import { recordUsage, usageSummary } from "@/lib/data/usage";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { runNightly } from "@/lib/jobs/nightly";
import { erasePersonalData } from "@/lib/jobs/retention";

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
    [3, "Omar Saleh"],
    [4, "Rami Haddad"],
  ] as const) {
    await t.prisma.person.create({ data: { id, fullName: name } });
  }
  // Dana, Tala and Rami are members now; Omar left last term. The bug report tests erase Tala's data.
  for (const [id, personId, endsOn] of [
    [10, 1, "2027-06-30"],
    [20, 2, "2027-06-30"],
    [30, 3, "2026-06-30"],
    [40, 4, "2027-06-30"],
  ] as const) {
    await t.prisma.position.create({ data: { id, personId, officeId: MC, title: "Member", startsOn: new Date("2025-07-01"), endsOn: new Date(endsOn) } });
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

describe("bug reports", () => {
  const image = { bytes: new Uint8Array([82, 73, 70, 70]), width: 10, height: 8 };
  let id: string;

  it("anyone signed in sends one, with or without a screenshot", async () => {
    ({ id } = await reportBug(member, { what: "Save does nothing on Hours", page: "/app/hours", browser: "Firefox" }, image));
    await reportBug(member, { what: "Typo on Home", page: null, browser: null }, null);
    const mine = await myBugReports(member);
    expect(mine.map((r) => [r.what, r.status, Boolean(r.image)])).toEqual([
      ["Typo on Home", "NEW", false],
      ["Save does nothing on Hours", "NEW", true],
    ]);
    expect(await myBugReports(admin)).toEqual([]);
  });

  it("allows five a day", async () => {
    expect(await allowBugReport(member)).toBe(true);
    for (let i = 0; i < 3; i++) await reportBug(member, { what: `Report ${i}`, page: null, browser: null }, null);
    expect(await allowBugReport(member)).toBe(false);
    expect(await allowBugReport(member, new Date(Date.now() + 86_400_001))).toBe(true);
  });

  it("only admins read them, count new ones and open screenshots", async () => {
    await expect(listBugReports(member, true)).rejects.toThrow(Forbidden);
    await expect(bugImage(member, id)).rejects.toThrow(Forbidden);
    expect(await newBugCount(member)).toBe(0);
    expect(await newBugCount(admin)).toBe(5);
    expect((await listBugReports(admin, true)).find((r) => r.id === id)).toMatchObject({ reporter: { fullName: "Tala Saab" }, image: { width: 10, height: 8 } });
    expect((await bugImage(admin, id))?.bytes).toEqual(image.bytes);
  });

  it("moves through statuses, logged, and the reporter sees it", async () => {
    await expect(setBugStatus(member, id, "FIXED")).rejects.toThrow(Forbidden);
    await setBugStatus(admin, id, "LOOKING");
    expect((await listBugReports(admin, true))[0]).toMatchObject({ status: "NEW" });
    await setBugStatus(admin, id, "FIXED");
    expect((await listBugReports(admin, false)).map((r) => r.id)).toEqual([id]);
    expect((await myBugReports(member)).find((r) => r.id === id)?.status).toBe("FIXED");
    expect(await t.prisma.auditEvent.count({ where: { action: "bug.status", targetId: id } })).toBe(2);
  });

  it("are in the reporter's download and go when their data is deleted", async () => {
    const data = await exportMyData(member);
    expect(data.problemsReported).toHaveLength(5);
    expect(data.problemsReported.find((r) => r.what.startsWith("Save"))?.screenshot).toBe("data:image/webp;base64,UklGRg==");
    await t.prisma.$transaction((tx) => erasePersonalData(tx as never, [member.personId], new Date()));
    expect(await t.prisma.bugReport.count()).toBe(0);
    expect(await t.prisma.bugImage.count()).toBe(0);
  });
});

describe("usage", () => {
  const at = (iso: string) => new Date(`${iso}T10:00:00Z`);

  it("counts each person once a day per feature, with their visits", async () => {
    await recordUsage(4, "meetings", at("2026-12-12"));
    await recordUsage(4, "meetings", at("2026-12-12"));
    await recordUsage(4, "home", at("2026-12-12"));
    await recordUsage(4, "meetings", at("2026-12-11"));
    await recordUsage(3, "meetings", at("2026-12-10"));
    await recordUsage(1, "admin/usage", at("2026-12-01"));
    await recordUsage(4, "hours", at("2026-11-20"));
    expect(await t.prisma.usageDay.findUnique({ where: { day_feature_personId: { day: new Date("2026-12-12"), feature: "meetings", personId: 4 } } })).toMatchObject({ views: 2 });
  });

  it("shows admins totals for the period and the one before, never names", async () => {
    await expect(usageSummary(member, 7, at("2026-12-12"))).rejects.toThrow(Forbidden);
    const week = await usageSummary(admin, 7, at("2026-12-12"));
    expect(week).toMatchObject({ people: 2, peopleBefore: 1, visits: 5, visitsBefore: 1, members: { used: 1, of: 2 } });
    expect(week.daily.map((d) => `${d.day}:${d.people}`).slice(-4)).toEqual(["2026-12-09:0", "2026-12-10:1", "2026-12-11:1", "2026-12-12:1"]);
    expect(week.features.slice(0, 2)).toEqual([
      { key: "meetings", label: "Meetings", people: 2, visits: 4, before: 0 },
      { key: "home", label: "Home", people: 1, visits: 1, before: 0 },
    ]);
    expect(week.features.find((f) => f.key === "admin/usage")).toMatchObject({ people: 0, before: 1 });
    expect(JSON.stringify(week)).not.toMatch(/Rami|Omar|Dana/);

    const month = await usageSummary(admin, 30, at("2026-12-12"));
    expect(month.daily).toHaveLength(30);
    expect(month.features.find((f) => f.key === "hours")).toMatchObject({ people: 1 });
  });

  it("is in the person's download and goes when their data is deleted", async () => {
    const data = await exportMyData({ personId: 3, standing: "alumni", grants: [] });
    expect(data.portalUse).toEqual([{ day: "2026-12-10", feature: "meetings", views: 1 }]);
    await t.prisma.$transaction((tx) => erasePersonalData(tx as never, [3], new Date()));
    expect(await t.prisma.usageDay.count({ where: { personId: 3 } })).toBe(0);
  });
});
