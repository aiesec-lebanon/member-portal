import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { listDirectory, PAGE_SIZE } from "@/lib/data/directory";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const MC = 182;
const LAU = 1001;
const AUB = 1002;
const term = { startsOn: new Date("2026-08-01"), endsOn: new Date("2027-07-31") };

const mcvpTm: Actor = { personId: 1, standing: "current", grants: [{ tier: "MCVP", officeId: MC, function: "Talent Management" }] };
const lcvpMkt: Actor = { personId: 2, standing: "current", grants: [{ tier: "LCVP", officeId: LAU, function: "Marketing" }] };
const member: Actor = { personId: 3, standing: "current", grants: [{ tier: "MEMBER", officeId: LAU, function: "Marketing" }] };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({
    data: [
      { id: MC, name: "AIESEC in Lebanon", kind: "MC" },
      { id: LAU, name: "LAU", kind: "LC", parentId: MC },
      { id: AUB, name: "AUB", kind: "LC", parentId: MC },
    ],
  });
  await t.prisma.person.createMany({
    data: [
      { id: 1, fullName: "Nour Haddad" },
      { id: 2, fullName: "Lea Mansour" },
      { id: 3, fullName: "Rana Aoun" },
      { id: 4, fullName: "Jad Khoury" },
      { id: 5, fullName: "Old Member" },
      { id: 6, fullName: "Purged Person", purgedAt: now },
    ],
  });
  await t.prisma.position.createMany({
    data: [
      { id: 1, personId: 1, officeId: MC, title: "MCVP Talent Management", function: "Talent Management", ...term },
      { id: 2, personId: 2, officeId: LAU, title: "LCVP Marketing", function: "Marketing", ...term },
      { id: 3, personId: 3, officeId: LAU, title: "Team Member", function: "marketing", ...term },
      { id: 4, personId: 4, officeId: AUB, title: "Team Member", function: "Outgoing Exchange", startsOn: new Date("2025-08-01"), endsOn: term.endsOn },
      { id: 5, personId: 4, officeId: AUB, title: "Team Leader", function: "Outgoing Exchange", ...term },
      { id: 6, personId: 5, officeId: LAU, title: "Team Member", function: "Marketing", startsOn: new Date("2025-08-01"), endsOn: new Date("2026-07-31") },
      { id: 7, personId: 6, officeId: LAU, title: "Team Member", function: "Marketing", ...term },
    ],
  });
  await t.prisma.syncRun.create({ data: { status: "SUCCEEDED", finishedAt: new Date("2026-12-11T00:01:00Z") } });
});

afterAll(async () => {
  await t.stop();
});

describe("listDirectory", () => {
  it("shows the MC everyone holding a position now, once each, with their newest role", async () => {
    const d = await listDirectory(mcvpTm, {}, now);
    expect(d.rows.map((r) => [r.fullName, r.title])).toEqual([
      ["Jad Khoury", "Team Leader"],
      ["Lea Mansour", "LCVP Marketing"],
      ["Nour Haddad", "MCVP Talent Management"],
      ["Rana Aoun", "Team Member"],
    ]);
    expect(d.rows.every((r) => r.canOpen)).toBe(true);
    expect(d.offices.map((o) => o.name)).toEqual(["AIESEC in Lebanon", "AUB", "LAU"]);
    expect(d.functions).toEqual(["Marketing", "Outgoing Exchange", "Talent Management"]);
    expect(d.syncedAt).toEqual(new Date("2026-12-11T00:01:00Z"));
  });

  it("limits an LCVP to their LC and lets them open only their function's profiles", async () => {
    const d = await listDirectory(lcvpMkt, {}, now);
    expect(d.rows.map((r) => [r.fullName, r.canOpen])).toEqual([
      ["Lea Mansour", true],
      ["Rana Aoun", true],
    ]);
  });

  it("refuses someone without a directory", async () => {
    await expect(listDirectory(member, {}, now)).rejects.toBeInstanceOf(Forbidden);
  });

  it.each([
    [{ q: "khoury" }, ["Jad Khoury"]],
    [{ q: "3" }, ["Rana Aoun"]],
    [{ officeId: LAU }, ["Lea Mansour", "Rana Aoun"]],
    [{ fn: "MARKETING" }, ["Lea Mansour", "Rana Aoun"]],
    [{ q: "nobody" }, []],
  ])("filters by %o", async (filter, names) => {
    expect((await listDirectory(mcvpTm, filter, now)).rows.map((r) => r.fullName)).toEqual(names);
  });

  it("pages results and clamps a bad page number", async () => {
    const extra = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => 100 + i);
    await t.prisma.person.createMany({ data: extra.map((id) => ({ id, fullName: `Zed ${id}` })) });
    await t.prisma.position.createMany({ data: extra.map((id) => ({ id, personId: id, officeId: AUB, title: "Team Member", ...term })) });

    const second = await listDirectory(mcvpTm, { page: 2 }, now);
    expect([second.total, second.pages, second.page, second.rows.length]).toEqual([PAGE_SIZE + 7, 2, 2, 7]);
    expect((await listDirectory(mcvpTm, { page: 99 }, now)).page).toBe(2);
    expect((await listDirectory(mcvpTm, { page: Number.NaN }, now)).page).toBe(1);
  });
});
