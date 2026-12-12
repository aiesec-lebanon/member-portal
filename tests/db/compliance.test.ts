import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import {
  addCaseNote,
  closeCase,
  concernDestinations,
  deleteCase,
  getCase,
  linkPerson,
  listCases,
  moveCaseToMc,
  myConcerns,
  newConcerns,
  personCases,
  raiseConcern,
  reopenCase,
  takeCase,
} from "@/lib/data/cases";
import { acceptPolicy, acceptanceTable, myPolicies, personPolicies, policiesToAccept, savePolicy, setPolicyRetired } from "@/lib/data/policies";
import { exportMyData } from "@/lib/data/privacy";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-12-12T09:00:00Z");
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string | null): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lcp: Actor, lcvp: Actor, mxp: Actor, member: Actor, dpo: Actor, alumna: Actor;
const concern = { kind: "CONDUCT" as const, what: "Shouted at a newcomer after the GA.", happenedOn: "2026-12-01", involved: "Someone in marketing", officeId: LAU, anonymous: false };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  matrix = await t.prisma.accessRight.findMany();
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  const people = [
    { id: 1, name: "Hala Itani", office: MC, role: "MCVP", fn: "Member Experience", to: "2027-06-30" },
    { id: 2, name: "Nour Khalil", office: LAU, role: "LCP", fn: "Presidency", to: "2027-06-30" },
    { id: 3, name: "Rami Khoury", office: LAU, role: "LCVP", fn: "Marketing", to: "2027-06-30" },
    { id: 4, name: "Tala Saab", office: LAU, role: "TM", fn: "Marketing", to: "2027-06-30" },
    { id: 5, name: "Karim Nassar", office: AUB, role: "TM", fn: "Marketing", to: "2027-06-30" },
    { id: 6, name: "Dana Mansour", office: MC, role: "MCM", fn: "Information Management", to: "2027-06-30" },
    { id: 7, name: "Lina Farah", office: LAU, role: "TM", fn: "Finance", to: "2026-06-30" },
    { id: 8, name: "Sami Aoun", office: LAU, role: "LCVP", fn: "Member Experience", to: "2027-06-30" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name } });
    await t.prisma.position.create({
      data: { id: p.id * 10, personId: p.id, officeId: p.office, title: p.role, roleName: p.role, function: p.fn, startsOn: new Date("2025-07-01"), endsOn: new Date(p.to) },
    });
  }
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lcp = actor(2, g("MEMBER", LAU, "Presidency"), g("LCP", LAU, "Presidency"));
  lcvp = actor(3, g("MEMBER", LAU, "Marketing"), g("LCVP", LAU, "Marketing"));
  member = actor(4, g("MEMBER", LAU, "Marketing"));
  dpo = actor(6, g("MEMBER", MC, "Information Management"), g("PLATFORM_ADMIN", MC, null), g("DPO", MC, null));
  alumna = { personId: 7, standing: "alumni", grants: [] };
  mxp = actor(8, g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience"));
});

afterAll(async () => {
  await t.stop();
});

describe("policies", () => {
  let conduct: string, pledge: string;

  it("only admins write policies", async () => {
    await expect(savePolicy(member, null, { title: "Code of conduct", body: "Be kind.", link: null, audience: "ALL", again: false })).rejects.toThrow(Forbidden);
    conduct = await savePolicy(mcvp, null, { title: "Code of conduct", body: "Be kind.", link: null, audience: "ALL", again: false });
    pledge = await savePolicy(dpo, null, { title: "Leaders' data pledge", body: "Keep data safe.", link: "https://example.org/pledge", audience: "LEADERS", again: false });
  });

  it("asks members for all-member policies and leaders for theirs too", async () => {
    expect((await myPolicies(member)).map((p) => p.title)).toEqual(["Code of conduct"]);
    expect((await policiesToAccept(lcvp)).map((p) => p.title)).toEqual(["Code of conduct", "Leaders' data pledge"]);
    expect(await policiesToAccept(alumna)).toEqual([]);
  });

  it("records acceptances and refuses policies not meant for them", async () => {
    await acceptPolicy(member, conduct);
    await acceptPolicy(member, conduct);
    expect(await policiesToAccept(member)).toEqual([]);
    await expect(acceptPolicy(member, pledge)).rejects.toThrow();
  });

  it("shows trackers who accepted in their committee only", async () => {
    const table = await acceptanceTable(lcp, LAU, now);
    expect(table.map((p) => [p.title, p.accepted, p.asked])).toEqual([
      ["Code of conduct", 1, 4],
      ["Leaders' data pledge", 0, 3],
    ]);
    expect(table[1].waiting.map((w) => w.fullName)).toEqual(["Nour Khalil", "Rami Khoury", "Sami Aoun"]);
    await expect(acceptanceTable(lcp, AUB, now)).rejects.toThrow(Forbidden);
    await expect(acceptanceTable(lcvp, LAU, now)).rejects.toThrow(Forbidden);
    expect(await personPolicies(lcp, 4, now)).toEqual([{ id: conduct, title: "Code of conduct", acceptedAt: expect.any(Date) }]);
    expect(await personPolicies(lcvp, 4, now)).toBeNull();
  });

  it("asks again after a new version, and stops asking once retired", async () => {
    await savePolicy(mcvp, conduct, { title: "Code of conduct", body: "Be kind, always.", link: null, audience: "ALL", again: true });
    const mine = await myPolicies(member);
    expect(mine[0]).toMatchObject({ version: 2, acceptedAt: null, acceptedBefore: true });
    await setPolicyRetired(mcvp, conduct, true, now);
    expect(await policiesToAccept(member)).toEqual([]);
    await setPolicyRetired(mcvp, conduct, false, now);
  });
});

describe("concerns and cases", () => {
  let named: string, anonymous: string, data: string;

  it("sends a concern to an LC they've been in or to the MC", async () => {
    expect((await concernDestinations(member)).map((o) => o.id)).toEqual([LAU, MC]);
    expect((await concernDestinations(alumna)).map((o) => o.id)).toEqual([LAU, MC]);
  });

  it("keeps the sender of a named concern and nothing of an anonymous one", async () => {
    named = await raiseConcern(member, concern, now);
    anonymous = await raiseConcern(member, { ...concern, officeId: MC, anonymous: true }, now);
    const rows = await t.prisma.case.findMany({ select: { id: true, reporterId: true, raisedOn: true } });
    expect(rows.find((r) => r.id === anonymous)).toEqual({ id: anonymous, reporterId: null, raisedOn: new Date("2026-12-12") });
    const audits = await t.prisma.auditEvent.findMany({ where: { action: "case.raise" }, select: { actorPersonId: true, targetId: true } });
    expect(audits).toEqual([{ actorPersonId: 4, targetId: named }]);
    expect((await myConcerns(member)).map((c) => [c.id, c.status])).toEqual([[named, "OPEN"]]);
  });

  it("lists cases to their committee's handlers and the MC", async () => {
    expect((await listCases(lcp, "OPEN")).map((c) => c.id)).toEqual([named]);
    expect((await listCases(mcvp, "OPEN")).map((c) => c.id).sort()).toEqual([named, anonymous].sort());
    expect(await listCases(lcvp, "OPEN")).toEqual([]);
    await expect(getCase(lcp, anonymous)).rejects.toThrow(Forbidden);
    expect(await newConcerns(mcvp)).toBe(2);
  });

  it("locks linked people out and logs every read", async () => {
    expect((await getCase(mxp, named)).what).toBe(concern.what);
    await linkPerson(lcp, named, 8);
    await expect(getCase(mxp, named)).rejects.toThrow(Forbidden);
    expect(await listCases(mxp, "OPEN")).toEqual([]);
    await expect(linkPerson(lcp, named, 2)).rejects.toThrow(Forbidden);
    expect(await personCases(mcvp, 8)).toEqual([expect.objectContaining({ id: named })]);
    expect(await t.prisma.auditEvent.count({ where: { action: "case.open", targetId: named } })).toBe(1);
  });

  it("takes, notes, closes and reopens, and the sender sees only the status", async () => {
    await takeCase(lcp, named);
    await addCaseNote(lcp, named, "Talked to both people.");
    await closeCase(lcp, named, { outcome: "SUPPORT", summary: "Agreed how to give feedback." }, now);
    const closed = await getCase(lcp, named);
    expect(closed).toMatchObject({ status: "CLOSED", outcome: "SUPPORT", handler: { id: 2, fullName: "Nour Khalil" } });
    expect(closed.events.map((e) => e.kind)).toEqual(["TAKEN", "NOTE", "CLOSED"]);
    expect(await myConcerns(member)).toEqual([expect.not.objectContaining({ outcome: expect.anything() })]);
    expect((await myConcerns(member))[0].status).toBe("CLOSED");
    await reopenCase(lcp, named);
    expect(await getCase(lcp, named)).toMatchObject({ status: "ACTIVE", outcome: null, summary: null });
  });

  it("moves a case to the MC, out of the LC's reach", async () => {
    await moveCaseToMc(lcp, named);
    await expect(getCase(lcp, named)).rejects.toThrow(Forbidden);
    expect(await getCase(mcvp, named)).toMatchObject({ status: "OPEN", onMc: true, handler: null });
  });

  it("lets the DPO see personal data concerns", async () => {
    data = await raiseConcern(member, { ...concern, kind: "PERSONAL_DATA" }, now);
    expect((await listCases(dpo, "OPEN")).map((c) => c.id)).toEqual([data]);
    await expect(getCase(dpo, anonymous)).rejects.toThrow(Forbidden);
  });

  it("deletes only closed cases, and only for MC handlers", async () => {
    await closeCase(lcp, data, { outcome: "NO_ACTION", summary: "Already fixed." }, now);
    await expect(deleteCase(lcp, data)).rejects.toThrow(Forbidden);
    await expect(deleteCase(mcvp, anonymous)).rejects.toThrow(Forbidden);
    await deleteCase(mcvp, data);
    expect(await t.prisma.case.count({ where: { id: data } })).toBe(0);
  });
});

describe("Your data and deletion", () => {
  it("exports acceptances and named concerns as sent", async () => {
    const mine = await exportMyData(member);
    expect(mine.policiesAccepted.map((p) => [p.policy.title, p.version])).toEqual([["Code of conduct", 1]]);
    expect(mine.concernsRaised).toHaveLength(1);
    expect(mine.concernsRaised[0]).toMatchObject({ kind: "CONDUCT", what: concern.what });
  });

  it("removes acceptances and the sender's name but keeps the cases", async () => {
    await erasePersonalData(t.prisma, [4, 2], now);
    expect(await t.prisma.policyAcceptance.count({ where: { personId: 4 } })).toBe(0);
    expect(await t.prisma.case.count({ where: { reporterId: 4 } })).toBe(0);
    expect(await t.prisma.case.count()).toBe(2);
    expect(await t.prisma.caseEvent.count({ where: { byId: 2 } })).toBe(0);
    expect(await t.prisma.casePerson.count({ where: { personId: 8 } })).toBe(1);
  });
});
