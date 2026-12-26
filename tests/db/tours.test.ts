import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/lib/access/policy";
import { exportMyData } from "@/lib/data/privacy";
import { markTourSeen, toursSeen } from "@/lib/data/tours";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const me: Actor = { personId: 1, standing: "current", grants: [{ tier: "MEMBER", officeId: 182, function: "Marketing" }] };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.person.create({ data: { id: 1, fullName: "Dana Mansour" } });
});

afterAll(async () => {
  await t.stop();
});

describe("page tours", () => {
  it("remembers the first showing once, and only for real tours", async () => {
    expect(await toursSeen(1)).toEqual([]);
    await markTourSeen(me, "/app/hours");
    await markTourSeen(me, "/app/hours");
    await markTourSeen(me, "/app/nowhere");
    expect(await toursSeen(1)).toEqual(["/app/hours"]);
  });

  it("records nothing while viewing as someone", async () => {
    await markTourSeen({ ...me, viewing: "LCVP Marketing, AIESEC in LAU" }, "/app/meetings");
    expect(await toursSeen(1)).toEqual(["/app/hours"]);
  });

  it("is in the person's download and goes when their data is deleted", async () => {
    const data = await exportMyData({ personId: 1, standing: "current", grants: [] });
    expect(data.pageTours.map((p) => p.tour)).toEqual(["/app/hours"]);
    await t.prisma.$transaction((tx) => erasePersonalData(tx as never, [1], new Date()));
    expect(await toursSeen(1)).toEqual([]);
  });
});
