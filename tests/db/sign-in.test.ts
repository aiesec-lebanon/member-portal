import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { findSession } from "@/lib/auth/session";
import { signIn } from "@/lib/auth/sign-in";
import { GisError, type GisPerson, type GisPosition } from "@/lib/gis/client";
import type { ExpaDetails } from "@/lib/people/details";

import { testDatabase } from "../db";

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const LAU = 1001;
const ABROAD = 5555;

function position(overrides: Partial<GisPosition> = {}): GisPosition {
  return {
    id: 901,
    personId: 42,
    officeId: LAU,
    officeName: "AIESEC in LAU",
    officeTag: "LC",
    officeParentId: 182,
    title: "LCVP Talent Management",
    roleName: "LCVP",
    function: "Talent Management",
    status: "active",
    startsOn: new Date("2026-08-01"),
    endsOn: new Date("2027-07-31"),
    ...overrides,
  };
}

const noDetails: ExpaDetails = { phone: null, countryCode: null, contactEmail: null, email: null, dob: null, academics: [] };

function gis(positions: GisPosition[], person: Partial<GisPerson> = {}, details: () => Promise<ExpaDetails> = async () => noDetails) {
  return {
    currentPerson: async () => ({ id: 42, fullName: "Rana Haddad", optOutOfStatistics: false, ...person, positions }),
    currentPersonDetails: details,
  };
}

const expaHolds = (overrides: Partial<ExpaDetails> = {}) => async (): Promise<ExpaDetails> => ({
  ...noDetails,
  phone: "71 234 567",
  countryCode: "+961",
  contactEmail: "rana@example.com",
  dob: "2004-05-20",
  academics: [{ organisationName: "LAU", title: null, backgrounds: ["Business"], startDate: "2023-09-01", endDate: "2027-06-30" }],
  ...overrides,
});

beforeAll(async () => {
  t = await testDatabase();
  await t.prisma.office.createMany({
    data: [
      { id: 182, name: "AIESEC in Lebanon", kind: "MC" },
      { id: LAU, name: "AIESEC in LAU", kind: "LC", parentId: 182 },
    ],
  });
});

beforeEach(async () => {
  await t.prisma.auditEvent.deleteMany();
  await t.prisma.person.deleteMany();
});

afterAll(async () => {
  await t.stop();
});

describe("signIn", () => {
  it("signs in a current member, saves their record and opens a session", async () => {
    const result = await signIn(t.prisma, gis([position()]), "user-token", now);
    if (!result.ok) throw new Error("expected sign-in");

    expect(await findSession(t.prisma, result.token, now)).toMatchObject({ personId: 42 });
    expect(await t.prisma.person.findUnique({ where: { id: 42 } })).toMatchObject({ fullName: "Rana Haddad", lastActiveAt: now });
    expect(await t.prisma.position.findMany({ select: { id: true } })).toEqual([{ id: 901 }]);
    expect(await t.prisma.auditEvent.findMany({ select: { action: true, actorPersonId: true } })).toEqual([
      { action: "auth.sign_in", actorPersonId: 42 },
    ]);
  });

  it("refuses someone with no position in AIESEC in Lebanon and keeps no record or session", async () => {
    const result = await signIn(t.prisma, gis([position({ officeId: ABROAD, officeParentId: 999 })]), "user-token", now);
    expect(result).toEqual({ ok: false, reason: "not_member" });
    expect(await t.prisma.person.count()).toBe(0);
    expect(await t.prisma.position.count()).toBe(0);
    expect(await t.prisma.session.count()).toBe(0);
  });

  it("lets members of a committee the nightly sync hasn't copied yet in, and saves the committee", async () => {
    const AUB = 1002;
    const result = await signIn(t.prisma, gis([position({ officeId: AUB, officeName: "AIESEC in AUB" })]), "user-token", now);
    expect(result.ok).toBe(true);
    expect(await t.prisma.office.findUnique({ where: { id: AUB } })).toMatchObject({ name: "AIESEC in AUB", kind: "LC", parentId: 182 });
    expect(await t.prisma.position.findMany({ select: { officeId: true } })).toEqual([{ officeId: AUB }]);
  });

  it("refuses a committee outside AIESEC in Lebanon even when its parent is unknown", async () => {
    const result = await signIn(t.prisma, gis([position({ officeId: 7777, officeParentId: ABROAD })]), "user-token", now);
    expect(result).toEqual({ ok: false, reason: "not_member" });
    expect(await t.prisma.office.findUnique({ where: { id: 7777 } })).toBeNull();
  });

  it("lets alumni in from their stored history when GIS lists no current position", async () => {
    await t.prisma.person.create({ data: { id: 42, fullName: "Rana Haddad" } });
    await t.prisma.position.create({
      data: { id: 700, personId: 42, officeId: LAU, title: "Team Member", status: "completed", startsOn: new Date("2024-02-01"), endsOn: new Date("2025-01-31") },
    });
    const result = await signIn(t.prisma, gis([]), "user-token", now);
    expect(result.ok).toBe(true);
    expect((await t.prisma.auditEvent.findFirstOrThrow()).meta).toEqual({ standing: "alumni" });
  });

  it("copies the details EXPA holds for a current member", async () => {
    const lau = await t.prisma.contentItem.findFirstOrThrow({ where: { section: "UNIVERSITY", note: "LAU" } });
    await signIn(t.prisma, gis([position()], {}, expaHolds()), "user-token", now);
    expect(await t.prisma.personDetails.findUnique({ where: { personId: 42 } })).toMatchObject({
      phone: "+96171234567",
      email: "rana@example.com",
      birthday: new Date("2004-05-20"),
      universityId: lau.id,
      universityOther: null,
      fieldOfStudy: "Business",
      graduationYear: 2027,
      memberFields: [],
      checkedAt: null,
    });
  });

  it("refreshes EXPA's values at each sign-in but keeps what the member set in the portal", async () => {
    await t.prisma.person.create({ data: { id: 42, fullName: "Rana Haddad" } });
    await t.prisma.personDetails.create({
      data: { personId: 42, phone: "+9613123456", fieldOfStudy: "Marketing", email: "old@example.com", memberFields: ["phone"] },
    });
    await signIn(t.prisma, gis([position()], {}, expaHolds({ contactEmail: null })), "user-token", now);
    expect(await t.prisma.personDetails.findUnique({ where: { personId: 42 } })).toMatchObject({
      phone: "+9613123456",
      email: null,
      fieldOfStudy: "Business",
      memberFields: ["phone"],
    });
  });

  it("still signs in when EXPA won't give the details, leaving them as they were", async () => {
    await t.prisma.person.create({ data: { id: 42, fullName: "Rana Haddad" } });
    await t.prisma.personDetails.create({ data: { personId: 42, phone: "+9613123456" } });
    const failing = async () => {
      throw new GisError("CurrentPersonDetails", 403);
    };
    expect((await signIn(t.prisma, gis([position()], {}, failing), "user-token", now)).ok).toBe(true);
    expect(await t.prisma.personDetails.findUnique({ where: { personId: 42 } })).toMatchObject({ phone: "+9613123456" });
  });

  it("reads no details for alumni", async () => {
    await t.prisma.person.create({ data: { id: 42, fullName: "Rana Haddad" } });
    await t.prisma.position.create({
      data: { id: 700, personId: 42, officeId: LAU, title: "Team Member", status: "completed", startsOn: new Date("2024-02-01"), endsOn: new Date("2025-01-31") },
    });
    let asked = false;
    const details = async () => {
      asked = true;
      return noDetails;
    };
    expect((await signIn(t.prisma, gis([], {}, details), "user-token", now)).ok).toBe(true);
    expect(asked).toBe(false);
    expect(await t.prisma.personDetails.count()).toBe(0);
  });

  it("updates details GIS changed and restores a purged record", async () => {
    await t.prisma.person.create({ data: { id: 42, fullName: "Old Name", purgedAt: now } });
    await signIn(t.prisma, gis([position({ title: "LCP" })], { fullName: "New Name", optOutOfStatistics: true }), "user-token", now);
    expect(await t.prisma.person.findUnique({ where: { id: 42 } })).toMatchObject({ fullName: "New Name", optOutOfStatistics: true, purgedAt: null });
    expect((await t.prisma.position.findUniqueOrThrow({ where: { id: 901 } })).title).toBe("LCP");
  });
});
