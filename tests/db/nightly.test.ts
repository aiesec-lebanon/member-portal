import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createSession, findSession } from "@/lib/auth/session";
import { recordAudit } from "@/lib/data/audit";
import { createGisClient } from "@/lib/gis/client";
import { runNightly } from "@/lib/jobs/nightly";

import { testDatabase } from "../db";
import { gisPosition, gisStub } from "../gis-stub";

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T01:00:00Z");
const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);

const offices: Record<string, { id: number; name: string; tag: string; parent: { id: number } }[]> = {
  "182": [
    { id: 1001, name: "AIESEC in LAU", tag: "LC", parent: { id: 182 } },
    { id: 1002, name: "AIESEC in AUB", tag: "LC", parent: { id: 182 } },
  ],
};

const people = {
  rana: { id: 42, full_name: "Rana Haddad", meta: null },
  karim: { id: 43, full_name: "Karim Nassar", meta: { opt_out_of_statistical_data: "yes" } },
};

const positionsByOffice: Record<number, object[]> = {
  182: [],
  1001: [{ ...gisPosition({ id: 1 }), person: people.rana }],
  1002: [
    { ...gisPosition({ id: 2, office: { id: 1002, name: "AIESEC in AUB", tag: "LC", parent: { id: 182 } }, end_date: "2026-11-30" }), person: people.karim },
    { ...gisPosition({ id: 3, office: { id: 9999, name: "Elsewhere", tag: "LC", parent: { id: 1 } } }), person: people.karim },
  ],
};

function gis(fail = false) {
  return createGisClient({
    url: "https://gis.test/graphql",
    serviceToken: "svc",
    fetch: gisStub({
      OfficeChildren: (v) =>
        fail
          ? { status: 502 }
          : { data: { committees: { data: offices[String((v.parentIds as number[]).join(","))] ?? [], paging: { total_pages: 1 } } } },
      MemberPositions: (v) => ({
        data: { memberPositions: { data: positionsByOffice[(v.filters as { office_id: number }).office_id] ?? [], paging: { total_pages: 1 } } },
      }),
    }).fetch,
  });
}

beforeAll(async () => {
  t = await testDatabase();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(async () => {
  await t.stop();
});

describe("nightly job", () => {
  it("copies the office tree, people and positions on the first run", async () => {
    const result = await runNightly(t.prisma, gis(), now);

    expect(result).toMatchObject({ ok: true, full: true, offices: 3, people: 2, positions: 2 });
    expect(await t.prisma.office.findMany({ select: { id: true, kind: true, parentId: true }, orderBy: { id: "asc" } })).toEqual([
      { id: 182, kind: "MC", parentId: null },
      { id: 1001, kind: "LC", parentId: 182 },
      { id: 1002, kind: "LC", parentId: 182 },
    ]);
    expect((await t.prisma.person.findUniqueOrThrow({ where: { id: 43 } })).optOutOfStatistics).toBe(true);
    expect(await t.prisma.position.count({ where: { officeId: 9999 } })).toBe(0);
    expect(await t.prisma.syncRun.findFirst({ select: { status: true } })).toEqual({ status: "SUCCEEDED" });
  });

  it("asks only for recently ended positions after a successful run", async () => {
    const stub = gisStub({
      OfficeChildren: () => ({ data: { committees: { data: [], paging: { total_pages: 1 } } } }),
      MemberPositions: () => ({ data: { memberPositions: { data: [], paging: { total_pages: 1 } } } }),
    });
    await runNightly(t.prisma, createGisClient({ url: "https://gis.test", serviceToken: "svc", fetch: stub.fetch }), now);
    const filters = stub.calls.find((c) => c.operation === "MemberPositions")?.variables.filters as Record<string, unknown>;
    expect(filters.end_date).toEqual({ from: "2025-11-06" });
  });

  describe("access", () => {
    beforeEach(async () => {
      await t.prisma.session.deleteMany();
    });

    it("ends sessions of people whose positions have ended, and keeps current members signed in", async () => {
      const rana = await createSession(t.prisma, 42, now);
      const karim = await createSession(t.prisma, 43, now);
      const result = await runNightly(t.prisma, gis(), now);

      expect(result.revoked).toBe(1);
      expect(await findSession(t.prisma, rana.token, now)).not.toBeNull();
      expect(await findSession(t.prisma, karim.token, now)).toBeNull();
    });

    it("changes no access when GIS fails, but records the failure", async () => {
      const karim = await createSession(t.prisma, 43, now);
      const result = await runNightly(t.prisma, gis(true), now);

      expect(result.ok).toBe(false);
      expect(await findSession(t.prisma, karim.token, now)).not.toBeNull();
      expect(await t.prisma.syncRun.findFirst({ where: { status: "FAILED" }, select: { errorCode: true } })).toEqual({ errorCode: "OfficeChildren" });
    });
  });

  describe("retention", () => {
    it("clears emergency contacts once the last position has ended, and only after a good sync", async () => {
      const contact = { emergencyName: "Mona", emergencyRelation: "Mother", emergencyPhone: "+9613123456" };
      await t.prisma.personDetails.createMany({
        data: [
          { personId: 42, phone: "+96171234567", ...contact },
          { personId: 43, phone: "+96170000000", ...contact },
        ],
      });

      expect((await runNightly(t.prisma, gis(true), now)).emergencyContacts).toBe(0);
      expect((await runNightly(t.prisma, gis(), now)).emergencyContacts).toBe(1);

      expect(await t.prisma.personDetails.findUniqueOrThrow({ where: { personId: 43 } })).toMatchObject({
        phone: "+96170000000",
        emergencyName: null,
        emergencyRelation: null,
        emergencyPhone: null,
      });
      expect(await t.prisma.personDetails.findUniqueOrThrow({ where: { personId: 42 } })).toMatchObject(contact);
    });

    it("clears personal data 24 months after the last position and visit, keeping the legacy record", async () => {
      await t.prisma.person.createMany({
        data: [
          { id: 50, fullName: "Old Alumna", lastActiveAt: daysAgo(800), optOutOfStatistics: true },
          { id: 51, fullName: "Recent Visitor", lastActiveAt: daysAgo(30) },
        ],
      });
      await t.prisma.position.createMany({
        data: [
          { id: 500, personId: 50, officeId: 1001, title: "LCP", startsOn: daysAgo(1200), endsOn: daysAgo(800) },
          { id: 510, personId: 51, officeId: 1001, title: "LCVP", startsOn: daysAgo(1200), endsOn: daysAgo(800) },
        ],
      });
      await createSession(t.prisma, 50, daysAgo(800));
      await t.prisma.personDetails.create({ data: { personId: 50, phone: "+96171234567" } });

      const result = await runNightly(t.prisma, gis(), now);

      expect(result.purged).toBe(1);
      expect(await t.prisma.person.findUniqueOrThrow({ where: { id: 50 } })).toMatchObject({
        fullName: "Old Alumna",
        lastActiveAt: null,
        optOutOfStatistics: false,
        purgedAt: now,
      });
      expect(await t.prisma.position.count({ where: { personId: 50 } })).toBe(1);
      expect(await t.prisma.session.count({ where: { personId: 50 } })).toBe(0);
      expect(await t.prisma.personDetails.count({ where: { personId: 50 } })).toBe(0);
      expect((await t.prisma.person.findUniqueOrThrow({ where: { id: 51 } })).purgedAt).toBeNull();
    });

    it("deletes old log entries on their own schedules", async () => {
      await t.prisma.auditEvent.deleteMany();
      await recordAudit(t.prisma, { actorPersonId: 42, action: "privacy.export", at: daysAgo(800) });
      await recordAudit(t.prisma, { actorPersonId: 42, action: "privacy.export", at: daysAgo(100) });
      await recordAudit(t.prisma, { actorPersonId: 42, action: "auth.sign_in", at: daysAgo(100) });
      await recordAudit(t.prisma, { actorPersonId: 42, action: "auth.sign_in", at: daysAgo(10) });
      await recordAudit(t.prisma, { actorPersonId: 99, action: "auth.denied", at: daysAgo(40) });
      await t.prisma.rateLimit.create({ data: { keyHash: "k", windowStart: daysAgo(2), count: 1 } });

      await runNightly(t.prisma, gis(), now);

      const left = await t.prisma.auditEvent.findMany({ where: { actorPersonId: { in: [42, 99] } }, select: { action: true }, orderBy: { at: "asc" } });
      expect(left.map((e) => e.action)).toEqual(["privacy.export", "auth.sign_in"]);
      expect(await t.prisma.rateLimit.count()).toBe(0);
    });
  });
});
