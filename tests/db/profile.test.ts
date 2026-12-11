import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { getPersonProfile } from "@/lib/data/profile";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const LAU = 1001;
const maya: Actor = { personId: 42, standing: "current", grants: [{ tier: "MEMBER", officeId: LAU, function: "Talent Management" }] };
const lcvpTm: Actor = { personId: 50, standing: "current", grants: [{ tier: "LCVP", officeId: LAU, function: "Talent Management" }] };
const otherLc: Actor = { personId: 51, standing: "current", grants: [{ tier: "LCP", officeId: 1002, function: null }] };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({
    data: [
      { id: 182, name: "AIESEC in Lebanon", kind: "MC" },
      { id: LAU, name: "LAU", kind: "LC", parentId: 182 },
      { id: 1002, name: "AUB", kind: "LC", parentId: 182 },
    ],
  });
  await t.prisma.person.createMany({ data: [{ id: 42, fullName: "Maya Khoury" }, { id: 60, fullName: "Gone Person", purgedAt: now }] });
  await t.prisma.position.createMany({
    data: [
      { id: 1, personId: 42, officeId: LAU, title: "Team Member", function: "Talent Management", startsOn: new Date("2025-08-01"), endsOn: new Date("2026-07-31") },
      { id: 2, personId: 42, officeId: LAU, title: "LCVP Talent Management", function: "Talent Management", startsOn: new Date("2026-08-01"), endsOn: new Date("2027-07-31") },
      { id: 3, personId: 42, officeId: 182, title: "Team Member", startsOn: new Date("2024-02-01"), endsOn: new Date("2024-07-31") },
      { id: 4, personId: 60, officeId: LAU, title: "Team Member", startsOn: new Date("2026-08-01") },
    ],
  });
});

afterAll(async () => {
  await t.stop();
});

describe("getPersonProfile", () => {
  it("returns roles current first, then newest first", async () => {
    const me = await getPersonProfile(maya, 42, now);
    expect(me?.fullName).toBe("Maya Khoury");
    expect(me?.positions.map((p) => [p.id, p.current])).toEqual([
      [2, true],
      [1, false],
      [3, false],
    ]);
    expect(me?.positions[0].office).toEqual({ name: "LAU", kind: "LC" });
  });

  it("lets a people-function leader in the same LC open the profile", async () => {
    expect((await getPersonProfile(lcvpTm, 42, now))?.id).toBe(42);
  });

  it("refuses a leader from another LC", async () => {
    await expect(getPersonProfile(otherLc, 42, now)).rejects.toBeInstanceOf(Forbidden);
  });

  it("finds no one for a purged or unknown person", async () => {
    expect(await getPersonProfile(lcvpTm, 60, now)).toBeNull();
    expect(await getPersonProfile(lcvpTm, 999, now)).toBeNull();
  });
});
