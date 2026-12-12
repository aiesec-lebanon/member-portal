import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { committeeReport, committeeTrend, impactReport, lcsTable, reportOffices, reportTargets, saveTargets } from "@/lib/data/reports";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-12-12T09:00:00Z");
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lcp: Actor, lcvp: Actor, member: Actor;
const blank = { members: "", joined: "", stayed: "", attendance: "", hours_per_member: "", reviews: "" };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  matrix = await t.prisma.accessRight.findMany();
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  const people = [
    { id: 1, name: "Hala Itani", office: MC, role: "MCVP", fn: "Member Experience", from: "2026-07-01", to: "2027-06-30" },
    { id: 2, name: "Nour Khalil", office: LAU, role: "LCP", fn: "Presidency", from: "2024-07-01", to: "2027-06-30" },
    { id: 3, name: "Rami Khoury", office: LAU, role: "LCVP", fn: "Marketing", from: "2024-07-01", to: "2027-06-30" },
    { id: 4, name: "Tala Saab", office: LAU, role: "TM", fn: "Marketing", from: "2025-07-01", to: "2027-06-30" },
    { id: 5, name: "Mira Aoun", office: LAU, role: "TM", fn: "Marketing", from: "2026-09-01", to: "2027-06-30" },
    { id: 6, name: "Omar Fakhoury", office: LAU, role: "TM", fn: "Finance", from: "2025-07-01", to: "2026-06-30" },
    { id: 7, name: "Rana Saleh", office: LAU, role: "TM", fn: "Marketing", from: "2026-07-01", to: "2027-06-30", optOut: true },
    { id: 8, name: "Karim Nassar", office: AUB, role: "TM", fn: "Marketing", from: "2026-07-01", to: "2027-06-30" },
    { id: 9, name: "Lina Farah", office: LAU, role: "TM", fn: "Finance", from: "2025-07-01", to: "2026-10-31" },
    { id: 10, name: "Joud Hamdan", office: LAU, role: "TM", fn: "Finance", from: "2026-02-01", to: "2026-06-30" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name, optOutOfStatistics: p.optOut ?? false } });
    await t.prisma.position.create({
      data: { id: p.id * 10, personId: p.id, officeId: p.office, title: p.role, roleName: p.role, function: p.fn, startsOn: new Date(p.from), endsOn: new Date(p.to) },
    });
  }
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lcp = actor(2, g("MEMBER", LAU, "Presidency"), g("LCP", LAU, "Presidency"));
  lcvp = actor(3, g("MEMBER", LAU, "Marketing"), g("LCVP", LAU, "Marketing"));
  member = actor(4, g("MEMBER", LAU, "Marketing"));

  const meeting = async (kind: "GENERAL_ASSEMBLY" | "TRAINING", startsAt: string, hours: number, marks: [number, "PRESENT" | "LATE" | "ABSENT"][]) => {
    const start = new Date(startsAt);
    const m = await t.prisma.meeting.create({
      data: { officeId: LAU, audience: "ALL", kind, title: kind, startsAt: start, endsAt: new Date(start.getTime() + hours * 3_600_000) },
    });
    for (const [personId, mark] of marks) await t.prisma.meetingInvite.create({ data: { meetingId: m.id, personId, mark, markedAt: start } });
  };
  await meeting("GENERAL_ASSEMBLY", "2026-10-01T15:00:00Z", 2, [
    [2, "PRESENT"],
    [4, "PRESENT"],
    [5, "LATE"],
    [9, "ABSENT"],
    [7, "PRESENT"],
  ]);
  await meeting("TRAINING", "2026-11-05T15:00:00Z", 1, [
    [4, "PRESENT"],
    [5, "PRESENT"],
  ]);
  const log = (personId: number, minutes: number, status: "CONFIRMED" | "PENDING") =>
    t.prisma.hourLog.create({
      data: { personId, officeId: LAU, workedOn: new Date("2026-10-10"), minutes, what: "Info session", category: "EVENT", status, decidedAt: status === "CONFIRMED" ? now : null },
    });
  await log(4, 180, "CONFIRMED");
  await log(7, 120, "CONFIRMED");
  await log(5, 60, "PENDING");

  const joined = await t.prisma.application.create({ data: { responseId: "r1", officeId: LAU, fullName: "Applicant One", submittedAt: new Date("2026-09-01T10:00:00Z"), outcome: "JOINED" } });
  await t.prisma.applicationMove.create({ data: { applicationId: joined.id, outcome: "JOINED", at: new Date("2026-09-08T10:00:00Z") } });
  await t.prisma.application.create({ data: { responseId: "r2", officeId: LAU, fullName: "Applicant Two", submittedAt: new Date("2026-09-02T10:00:00Z") } });

  await t.prisma.recognition.create({ data: { giverId: 4, receiverId: 5, officeId: LAU, value: "LIVING_DIVERSITY", message: "Thanks", createdAt: new Date("2026-10-02T10:00:00Z") } });
  await t.prisma.recognition.create({ data: { giverId: 7, receiverId: 4, officeId: LAU, value: "LIVING_DIVERSITY", message: "Thanks", createdAt: new Date("2026-10-02T10:00:00Z") } });
  await t.prisma.goal.create({ data: { personId: 4, term: "26.27", title: "Run a session", status: "DONE" } });
  await t.prisma.goal.create({ data: { personId: 5, term: "26.27", title: "Bring friends", status: "ON_TRACK" } });
  await t.prisma.review.create({ data: { personId: 4, officeId: LAU, term: "26.27", kind: "MID", discussedAt: new Date("2026-11-20T10:00:00Z") } });
  await t.prisma.learning.create({ data: { personId: 5, kind: "COURSE", title: "Canva", on: new Date("2026-10-20") } });
  await t.prisma.nextTermPlan.create({ data: { personId: 4, term: "27.28", aim: "LEAD_TEAM" } });
  await t.prisma.reportTarget.create({ data: { officeId: LAU, term: "26.27", metric: "members", value: 6 } });
});

afterAll(async () => {
  await t.stop();
});

describe("who sees reports", () => {
  it("shows presidents and VPs their committee, and MC roles every committee", async () => {
    expect((await reportOffices(lcp)).map((o) => o.id)).toEqual([LAU]);
    expect((await reportOffices(lcvp)).map((o) => o.id)).toEqual([LAU]);
    expect((await reportOffices(mcvp)).map((o) => o.id)).toEqual([AUB, LAU, MC]);
    expect(await reportOffices(member)).toEqual([]);
    expect((await reportOffices(lcvp, "report.targets")).map((o) => o.id)).toEqual([]);
    expect((await reportOffices(mcvp, "report.targets")).map((o) => o.id)).toEqual([AUB, LAU, MC]);
    await expect(committeeReport(member, LAU, "26.27", now)).rejects.toThrow(Forbidden);
    await expect(committeeReport(lcp, AUB, "26.27", now)).rejects.toThrow(Forbidden);
    await expect(lcsTable(lcp, "26.27", now)).rejects.toThrow(Forbidden);
    await expect(impactReport(lcvp, "26.27", now)).rejects.toThrow(Forbidden);
    expect(await committeeReport(lcp, LAU, "27.28", now)).toBeNull();
  });
});

describe("a committee's report", () => {
  it("counts the term so far against last term by the same date, without anyone who opted out of statistics", async () => {
    const report = (await committeeReport(lcp, LAU, "26.27", now))!;
    expect(report).toMatchObject({ term: "26.27", previousTerm: "25.26", ongoing: true, canSetTargets: true });
    const f = report.figures;
    expect(f.people).toEqual({ members: 5, leaders: 2, joined: 1, left: 1, stayed: { count: 4, of: 6, percent: 67 } });
    expect(f.optedOut).toBe(1);
    expect(f.recruitment).toEqual({ applications: 2, joined: 1, notSelected: 0, withdrew: 0, open: 1, daysToDecision: 7 });
    expect(f.meetings).toEqual({ held: 2, attendance: { count: 5, of: 6, percent: 83 }, hours: 11, fromMeetings: 8, logged: 3, perMember: 2.2, trainings: 1, trainingsAttended: 2 });
    expect(f.engagement).toMatchObject({ recognition: 1, checkIns: 0, pulse: null });
    expect(f.growth).toMatchObject({ withGoals: { count: 2, of: 5 }, goalsDone: { count: 1, of: 2 }, reviewed: { count: 1, percent: 20 }, learning: 1, nextTerm: { count: 1, of: 5 } });
    expect(report.last.people).toMatchObject({ members: 5, joined: 3 });
    expect(report.headline.find((h) => h.key === "members")).toMatchObject({ value: 5, before: 5, target: 6, met: false });
    expect((await committeeReport(lcvp, LAU, "26.27", now))!.canSetTargets).toBe(false);
  });

  it("shows the last four terms", async () => {
    expect(await committeeTrend(lcp, LAU, "26.27", now)).toEqual([
      { term: "23.24", members: 0, stayed: null, attendance: null, perMember: null },
      { term: "24.25", members: 2, stayed: null, attendance: null, perMember: 0 },
      { term: "25.26", members: 6, stayed: 100, attendance: null, perMember: 0 },
      { term: "26.27", members: 5, stayed: 67, attendance: 83, perMember: 2.2 },
    ]);
  });
});

describe("national views", () => {
  it("compares LCs with a total, and sums up the term", async () => {
    const table = (await lcsTable(mcvp, "26.27", now))!;
    expect(table.rows.map((r) => [r.label, r.members, r.applications, r.reviewed])).toEqual([
      ["AIESEC in AUB", 1, 0, 0],
      ["AIESEC in LAU", 5, 2, 20],
    ]);
    expect(table.total).toMatchObject({ members: 6, joined: 2, attendance: 83 });
    expect(table.optedOut).toBe(1);
    const impact = (await impactReport(mcvp, "26.27", now))!;
    expect(impact.figures.people).toMatchObject({ members: 7, leaders: 3 });
    expect(impact.figures.meetings).toMatchObject({ hours: 11, trainingsAttended: 2 });
  });
});

describe("targets", () => {
  it("are set by the LCP or the MC for this term and the next", async () => {
    await expect(reportTargets(lcvp, LAU, "26.27", now)).rejects.toThrow(Forbidden);
    await expect(saveTargets(lcvp, LAU, "26.27", { ...blank, members: "10" }, now)).rejects.toThrow(Forbidden);
    expect(await saveTargets(lcp, LAU, "25.26", blank, now)).toEqual({ error: "Targets can be set for this term and the next only." });
    expect((await saveTargets(lcp, LAU, "26.27", { ...blank, stayed: "101" }, now)).fields).toHaveProperty("stayed");
    expect(await saveTargets(lcp, LAU, "26.27", { ...blank, stayed: "75", hours_per_member: "4.5" }, now)).toEqual({});
    expect((await reportTargets(lcp, LAU, "26.27", now))!.targets).toEqual({ stayed: 75, hours_per_member: 4.5 });
    expect(await saveTargets(mcvp, AUB, "27.28", { ...blank, members: "30" }, now)).toEqual({});
    expect(await reportTargets(lcp, LAU, "25.26", now)).toBeNull();
  });
});
