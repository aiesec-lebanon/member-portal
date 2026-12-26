import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { detailsPrompt, getDetailsEditor, listUniversities, putOffDetails, saveMyDetails } from "@/lib/data/details";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { DetailsInput } from "@/lib/people/details";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const member: Actor = { personId: 42, standing: "current", grants: [{ tier: "MEMBER", officeId: 1001, function: "Marketing" }] };
const alumnus: Actor = { personId: 43, standing: "alumni", grants: [] };

const input = (overrides: Partial<DetailsInput> = {}): DetailsInput => ({
  phone: null,
  email: null,
  birthday: null,
  universityId: null,
  universityOther: null,
  fieldOfStudy: null,
  graduationYear: null,
  emergencyName: null,
  emergencyRelation: null,
  emergencyPhone: null,
  ...overrides,
});

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.person.createMany({ data: [{ id: 42, fullName: "Lea Nassar" }, { id: 43, fullName: "Old Timer" }] });
});

beforeEach(async () => {
  await t.prisma.personDetails.deleteMany();
  await t.prisma.auditEvent.deleteMany();
});

afterAll(async () => {
  await t.stop();
});

describe("member details", () => {
  it("lists the universities members can pick, in the admin's order", async () => {
    expect((await listUniversities()).map((u) => u.note)).toEqual(["LAU", "AUB"]);
  });

  it("saves a member's own details, records who changed them and marks them checked", async () => {
    await saveMyDetails(member, input({ phone: "+96171234567", emergencyName: "Mona Nassar", emergencyPhone: "+9613123456" }), now);
    expect(await t.prisma.personDetails.findUniqueOrThrow({ where: { personId: 42 } })).toMatchObject({
      phone: "+96171234567",
      emergencyName: "Mona Nassar",
      memberFields: ["phone"],
      checkedAt: now,
    });
    expect(await t.prisma.auditEvent.findMany({ select: { action: true, actorPersonId: true, targetId: true, meta: true } })).toEqual([
      { action: "person.details_update", actorPersonId: 42, targetId: "42", meta: null },
    ]);
  });

  it("keeps values that still match EXPA as EXPA's", async () => {
    await t.prisma.personDetails.create({ data: { personId: 42, phone: "+96171234567", fieldOfStudy: "Business" } });
    await saveMyDetails(member, input({ phone: "+96171234567", fieldOfStudy: "Marketing" }), now);
    expect((await t.prisma.personDetails.findUniqueOrThrow({ where: { personId: 42 } })).memberFields).toEqual(["fieldOfStudy"]);
  });

  it("refuses a university that is both picked and typed", async () => {
    const lau = (await listUniversities())[0];
    await expect(saveMyDetails(member, input({ universityId: lau.id, universityOther: "Elsewhere" }), now)).rejects.toThrow();
  });

  it("puts the Home card off without changing the details", async () => {
    await putOffDetails(member, now);
    expect(await t.prisma.personDetails.findUniqueOrThrow({ where: { personId: 42 } })).toMatchObject({ phone: null, checkedAt: now });
  });

  it("asks on Home to add details, or to check what EXPA filled in, until saved or put off", async () => {
    expect(await detailsPrompt(member)).toBe("add");
    await t.prisma.personDetails.create({ data: { personId: 42, graduationYear: 2028 } });
    expect(await detailsPrompt(member)).toBe("check");
    await putOffDetails(member, now);
    expect(await detailsPrompt(member)).toBeNull();
    expect(await detailsPrompt(alumnus)).toBeNull();
  });

  it("is for current members only", async () => {
    await expect(getDetailsEditor(alumnus)).rejects.toThrow(Forbidden);
    await expect(saveMyDetails(alumnus, input(), now)).rejects.toThrow(Forbidden);
    await expect(putOffDetails(alumnus, now)).rejects.toThrow(Forbidden);
    expect(await t.prisma.personDetails.count()).toBe(0);
  });
});
