import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { testDatabase } from "../db";

let t: Awaited<ReturnType<typeof testDatabase>>;

beforeAll(async () => {
  t = await testDatabase();
});

afterAll(async () => {
  await t.stop();
});

describe("database schema", () => {
  it("has row level security on every table", async () => {
    const { rows } = await t.pg.query<{ relname: string; relrowsecurity: boolean }>(
      "SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'",
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
  });

  it("starts with a rule for each GIS leadership role and the MCM IM", async () => {
    const rules = await t.prisma.roleRule.findMany({ select: { roleName: true, titleContains: true, tier: true } });
    expect(rules.map((r) => `${r.roleName ?? r.titleContains}:${r.tier}`).sort()).toEqual([
      "LCP:LCP",
      "LCVP:LCVP",
      "MCM IM:DPO",
      "MCM IM:PLATFORM_ADMIN",
      "MCP:MCVP",
      "MCVP:MCVP",
      "TL:TEAM_LEADER",
    ]);
  });

  it("starts the public site with the approved copy and no member quotes", async () => {
    const items = await t.prisma.contentItem.groupBy({ by: ["section"], _count: true, orderBy: { section: "asc" } });
    expect(Object.fromEntries(items.map((i) => [i.section, i._count]))).toEqual({ STAT: 4, ACTIVITY: 3, PATH_STEP: 5, EVENT: 3, FAQ: 4, UNIVERSITY: 2 });
    expect(await t.prisma.testimonial.count()).toBe(0);
  });

  it("refuses to show a member quote without consent on file", async () => {
    const quote = { quote: "It changed how I lead.", displayName: "Rana A.", role: "Team leader" };
    await expect(t.prisma.testimonial.create({ data: { ...quote, visible: true } })).rejects.toThrow();
    await expect(t.prisma.testimonial.create({ data: { ...quote, visible: true, consentGivenOn: new Date("2026-12-01") } })).rejects.toThrow();
    const shown = await t.prisma.testimonial.create({
      data: { ...quote, visible: true, consentGivenOn: new Date("2026-12-01"), consentVersion: "2026-12" },
    });
    expect(shown.visible).toBe(true);
    await t.prisma.testimonial.delete({ where: { id: shown.id } });
  });

  it("stores a member's position in an office tree", async () => {
    await t.prisma.office.create({ data: { id: 182, name: "AIESEC in Lebanon", kind: "MC" } });
    await t.prisma.office.create({ data: { id: 1001, name: "AIESEC in LAU", kind: "LC", parentId: 182 } });
    await t.prisma.person.create({ data: { id: 4410286, fullName: "Test Member" } });
    await t.prisma.position.create({
      data: { id: 1, personId: 4410286, officeId: 1001, title: "LCVP Talent Management", startsOn: new Date("2026-08-01") },
    });

    const person = await t.prisma.person.findUniqueOrThrow({
      where: { id: 4410286 },
      include: { positions: { include: { office: { include: { parent: true } } } } },
    });
    expect(person.positions[0].office.parent?.id).toBe(182);
  });

  it("removes sessions and positions with the person", async () => {
    await t.prisma.session.create({ data: { idHash: "h1", personId: 4410286, expiresAt: new Date(Date.now() + 3600_000) } });
    await t.prisma.person.delete({ where: { id: 4410286 } });
    expect(await t.prisma.session.count()).toBe(0);
    expect(await t.prisma.position.count()).toBe(0);
  });
});
