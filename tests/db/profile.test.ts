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
const lcvpMkt: Actor = { personId: 52, standing: "current", grants: [{ tier: "LCVP", officeId: LAU, function: "Marketing" }] };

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

  it("shows details and last sign-in to anyone who may open the record, and the emergency contact only to people leads", async () => {
    const aub = await t.prisma.contentItem.findFirstOrThrow({ where: { note: "AUB" } });
    await t.prisma.person.update({ where: { id: 42 }, data: { lastActiveAt: now } });
    await t.prisma.person.create({ data: { id: 70, fullName: "Hadi Mansour" } });
    await t.prisma.position.create({
      data: { id: 7, personId: 70, officeId: LAU, title: "Team Member", function: "Marketing", startsOn: new Date("2026-08-01"), endsOn: new Date("2027-07-31") },
    });
    await t.prisma.personDetails.create({
      data: { personId: 70, phone: "+96171234567", universityId: aub.id, emergencyName: "Mona Mansour", emergencyRelation: "Mother", emergencyPhone: "+9613123456" },
    });

    const lead = await getPersonProfile(lcvpTm, 70, now);
    expect(lead?.details).toMatchObject({ phone: "+96171234567", university: "American University of Beirut (AUB)" });
    expect(lead?.private).toEqual({ emergency: { name: "Mona Mansour", relation: "Mother", phone: "+9613123456" } });
    expect(lead?.signIn).toEqual({ last: null });

    const ownFunction = await getPersonProfile(lcvpMkt, 70, now);
    expect(ownFunction?.details?.phone).toBe("+96171234567");
    expect(ownFunction?.private).toBeNull();
    expect(ownFunction?.signIn).toEqual({ last: null });
    expect((await getPersonProfile(lcvpTm, 42, now))?.signIn).toEqual({ last: now });

    expect((await getPersonProfile(maya, 42, now))?.private).toEqual({ emergency: null });
    expect((await getPersonProfile(maya, 42, now))?.signIn).toBeNull();
    expect((await getPersonProfile(maya, 42, now))?.details).toBeNull();
  });

  it("finds no one for a purged or unknown person", async () => {
    expect(await getPersonProfile(lcvpTm, 60, now)).toBeNull();
    expect(await getPersonProfile(lcvpTm, 999, now)).toBeNull();
  });
});
