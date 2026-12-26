import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { listTeams } from "@/lib/data/teams";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-11T10:00:00Z");
const [MC, LAU, AUB] = [182, 1001, 1002];
const lcvpMkt: Actor = { personId: 2, standing: "current", grants: [{ tier: "LCVP", officeId: LAU, function: "Marketing" }] };
const member: Actor = { personId: 3, standing: "current", grants: [{ tier: "MEMBER", officeId: LAU, function: "Marketing" }] };
const mcvp: Actor = { personId: 9, standing: "current", grants: [{ tier: "MCVP", officeId: MC, function: "Talent Management" }] };
const alumnus: Actor = { personId: 8, standing: "alumni", grants: [] };

const term = (start: number) => ({ startsOn: new Date(`${start}-08-01`), endsOn: new Date(`${start + 1}-07-31`) });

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
  const people = ["Rami President", "Lea Leader", "Test Member", "Nour Finance", "Omar Old", "Hadi Lowercase", "Sami Nofunction", "Gone Alumna", "Maya Mcvp", "Ziad Aub"];
  await t.prisma.person.createMany({ data: people.map((fullName, i) => ({ id: i + 1, fullName })) });
  await t.prisma.position.createMany({
    data: [
      { id: 1, personId: 1, officeId: LAU, title: "LCP", roleName: "LCP", ...term(2026) },
      { id: 2, personId: 2, officeId: LAU, title: "LCVP Marketing", roleName: "LCVP", function: "Marketing", ...term(2026) },
      { id: 3, personId: 3, officeId: LAU, title: "Team Member", function: "Marketing", ...term(2026) },
      { id: 4, personId: 4, officeId: LAU, title: "Team Member", function: "Finance", ...term(2026) },
      { id: 5, personId: 5, officeId: LAU, title: "Team Member", function: "Marketing", ...term(2024) },
      { id: 6, personId: 6, officeId: LAU, title: "Team Leader", roleName: "TL", function: "marketing", ...term(2026) },
      { id: 7, personId: 7, officeId: LAU, title: "Team Member", ...term(2026) },
      { id: 8, personId: 8, officeId: LAU, title: "Team Member", function: "Marketing", ...term(2025) },
      { id: 9, personId: 9, officeId: MC, title: "MCVP Talent Management", roleName: "MCVP", function: "Talent Management", ...term(2026) },
      { id: 10, personId: 10, officeId: AUB, title: "Team Member", function: "Marketing", ...term(2026) },
    ],
  });
});

afterAll(async () => {
  await t.stop();
});

const names = (team: { people: { fullName: string }[] } | undefined) => team?.people.map((p) => p.fullName);

describe("listTeams", () => {
  it("groups this term's people by function, president apart and leads first", async () => {
    const d = await listTeams(lcvpMkt, {}, now);
    expect(d).toMatchObject({ office: { id: LAU }, term: "26.27", currentTerm: "26.27", count: 6, leads: true, leader: true });
    expect(d.presidents.map((p) => p.fullName)).toEqual(["Rami President"]);
    expect(d.teams.map((team) => team.fn)).toEqual(["Finance", "Marketing", "Other roles"]);
    expect(names(d.teams[1])).toEqual(["Lea Leader", "Hadi Lowercase", "Test Member"]);
    expect(d.teams[1].people.map((p) => p.lead)).toEqual([true, false, false]);
  });

  it("lets a leader step back through every term the committee had", async () => {
    const d = await listTeams(lcvpMkt, { term: "24.25" }, now);
    expect(d.terms).toEqual(["26.27", "25.26", "24.25"]);
    expect(names(d.teams.find((team) => team.fn === "Marketing"))).toEqual(["Omar Old"]);
    expect(d.presidents).toEqual([]);
    expect((await listTeams(lcvpMkt, { term: "19.20" }, now)).term).toBe("26.27");
  });

  it("links only the records the leader may open", async () => {
    const d = await listTeams(lcvpMkt, {}, now);
    const open = [...d.presidents, ...d.teams.flatMap((team) => team.people)].filter((p) => p.canOpen).map((p) => p.fullName);
    expect(open.sort()).toEqual(["Hadi Lowercase", "Lea Leader", "Test Member"]);
  });

  it("shows a leader the Member Committee as members see it", async () => {
    const d = await listTeams(lcvpMkt, { officeId: MC, term: "24.25" }, now);
    expect(d).toMatchObject({ office: { id: MC }, term: "26.27", terms: ["26.27"], leads: false, leader: true });
    expect(names(d.teams[0])).toEqual(["Maya Mcvp"]);
    expect(d.teams[0].people[0].canOpen).toBe(false);
  });

  it("keeps a leader to their committees, and lets a national people lead pick any", async () => {
    expect((await listTeams(lcvpMkt, { officeId: AUB }, now)).office.id).toBe(LAU);
    expect((await listTeams(lcvpMkt, {}, now)).offices.map((o) => o.id)).toEqual([MC, LAU]);
    const d = await listTeams(mcvp, { officeId: AUB }, now);
    expect(d.offices.map((o) => o.id)).toEqual([MC, AUB, LAU]);
    expect(names(d.teams[0])).toEqual(["Ziad Aub"]);
    expect(d.teams[0].people[0].canOpen).toBe(true);
    expect((await listTeams(mcvp, {}, now)).office.id).toBe(MC);
  });

  it("gives members this term's names in their LC and the Member Committee, opening only themselves", async () => {
    const d = await listTeams(member, { term: "24.25", officeId: AUB }, now);
    expect(d).toMatchObject({ office: { id: LAU }, term: "26.27", terms: ["26.27"], leads: false, leader: false });
    expect(d.offices.map((o) => o.id)).toEqual([MC, LAU]);
    const everyone = [...d.presidents, ...d.teams.flatMap((team) => team.people)];
    expect(everyone.filter((p) => p.canOpen).map((p) => [p.fullName, p.self])).toEqual([["Test Member", true]]);
    expect((await listTeams(member, { officeId: MC }, now)).presidents).toEqual([]);
  });

  it("refuses alumni", async () => {
    await expect(listTeams(alumnus, {}, now)).rejects.toThrow(Forbidden);
  });
});
