import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/lib/access/policy";
import { getMyProfile } from "@/lib/data/me";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const maya: Actor = { personId: 42, standing: "current", grants: [] };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({
    data: [
      { id: 182, name: "AIESEC in Lebanon", kind: "MC" },
      { id: 1001, name: "LAU", kind: "LC", parentId: 182 },
    ],
  });
  await t.prisma.person.create({ data: { id: 42, fullName: "Maya Khoury" } });
  await t.prisma.position.createMany({
    data: [
      { id: 1, personId: 42, officeId: 1001, title: "Team Member", function: "Talent Management", startsOn: new Date("2025-08-01"), endsOn: new Date("2026-07-31") },
      { id: 2, personId: 42, officeId: 1001, title: "LCVP Talent Management", function: "Talent Management", startsOn: new Date("2026-08-01"), endsOn: new Date("2027-07-31") },
      { id: 3, personId: 42, officeId: 182, title: "Team Member", startsOn: new Date("2024-02-01"), endsOn: new Date("2024-07-31") },
    ],
  });
});

afterAll(async () => {
  await t.stop();
});

describe("getMyProfile", () => {
  it("returns the person's roles, current first, then newest first", async () => {
    const me = await getMyProfile(maya, now);
    expect(me.fullName).toBe("Maya Khoury");
    expect(me.positions.map((p) => [p.id, p.current])).toEqual([
      [2, true],
      [1, false],
      [3, false],
    ]);
    expect(me.positions[0].office).toEqual({ name: "LAU", kind: "LC" });
  });
});
