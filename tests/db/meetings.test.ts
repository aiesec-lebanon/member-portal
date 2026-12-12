import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { addAway, deleteAway, myAway } from "@/lib/data/away";
import { decideHours, deleteHours, hoursSummary, hoursToConfirm, logHours } from "@/lib/data/hours";
import {
  addInvite,
  awaySoon,
  cancelMeeting,
  committeeTeams,
  createMeeting,
  getMeeting,
  listMeetings,
  markAttendance,
  meetingOffices,
  nextMeeting,
  removeInvite,
  updateMeeting,
} from "@/lib/data/meetings";
import { exportMyData } from "@/lib/data/privacy";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";
import type { MeetingInput } from "@/lib/meetings/inputs";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-12-12T09:00:00Z");
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lcp: Actor, lauMxp: Actor, marketingTl: Actor, marketer: Actor, financer: Actor, aubMxp: Actor;

const input = (overrides: Partial<MeetingInput> = {}): MeetingInput => ({
  title: "General assembly",
  kind: "GENERAL_ASSEMBLY",
  place: "LAU Byblos, room 204",
  link: null,
  audience: "ALL",
  team: null,
  agenda: null,
  startsAt: new Date("2026-12-11T16:00:00Z"),
  endsAt: new Date("2026-12-11T18:00:00Z"),
  repeats: [],
  scope: "ONE",
  ...overrides,
});

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  matrix = await t.prisma.accessRight.findMany();
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  const people = [
    { id: 1, name: "Hala Itani", office: MC, title: "MCVP Member Experience", role: "MCVP", fn: "Member Experience" },
    { id: 2, name: "Nour Khalil", office: LAU, title: "LCP", role: "LCP", fn: "Presidency" },
    { id: 3, name: "Rami Khoury", office: LAU, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 4, name: "Tala Saab", office: LAU, title: "Team Leader", role: "TL", fn: "Marketing" },
    { id: 5, name: "Mira Aoun", office: LAU, title: "Team Member", role: "TM", fn: "Marketing" },
    { id: 6, name: "Omar Fakhoury", office: LAU, title: "Team Member", role: "TM", fn: "Finance" },
    { id: 7, name: "Rana Saleh", office: AUB, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 8, name: "Karim Nassar", office: LAU, title: "Team Member", role: "TM", fn: "Marketing", endsOn: "2026-11-30" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name } });
    await t.prisma.position.create({
      data: {
        id: p.id * 10,
        personId: p.id,
        officeId: p.office,
        title: p.title,
        roleName: p.role,
        function: p.fn,
        startsOn: new Date("2026-07-01"),
        endsOn: new Date(p.endsOn ?? "2027-06-30"),
      },
    });
  }
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lcp = actor(2, g("MEMBER", LAU, "Presidency"), g("LCP", LAU, "Presidency"));
  lauMxp = actor(3, g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience"));
  marketingTl = actor(4, g("MEMBER", LAU, "Marketing"), g("TEAM_LEADER", LAU, "Marketing"));
  marketer = actor(5, g("MEMBER", LAU, "Marketing"));
  financer = actor(6, g("MEMBER", LAU, "Finance"));
  aubMxp = actor(7, g("MEMBER", AUB, "Member Experience"), g("LCVP", AUB, "Member Experience"));
});

afterAll(async () => {
  await t.stop();
});

let assembly: string, teamMeeting: string, leaders: string;

describe("planning meetings", () => {
  it("expects everyone in the committee now, one team, or its leaders", async () => {
    assembly = await createMeeting(lauMxp, LAU, input(), now);
    teamMeeting = await createMeeting(marketingTl, LAU, input({ title: "Marketing weekly", kind: "TEAM", audience: "TEAM", team: "marketing" }), now);
    leaders = await createMeeting(lcp, LAU, input({ title: "Leadership", kind: "LEADERSHIP", audience: "LEADERS", startsAt: new Date("2026-12-20T16:00:00Z"), endsAt: new Date("2026-12-20T17:00:00Z") }), now);
    const names = async (id: string) => (await getMeeting(lcp, id, now))!.invites.map((i) => i.fullName);
    expect(await names(assembly)).toEqual(["Mira Aoun", "Nour Khalil", "Omar Fakhoury", "Rami Khoury", "Tala Saab"]);
    expect(await names(teamMeeting)).toEqual(["Mira Aoun", "Tala Saab"]);
    expect(await names(leaders)).toEqual(["Nour Khalil", "Rami Khoury", "Tala Saab"]);
  });

  it("is for leaders of that committee", async () => {
    await expect(createMeeting(marketer, LAU, input(), now)).rejects.toThrow(Forbidden);
    await expect(createMeeting(aubMxp, LAU, input(), now)).rejects.toThrow(Forbidden);
    expect(await committeeTeams(lauMxp, LAU, now)).toEqual(["Finance", "Marketing", "Member Experience", "Presidency"]);
    expect((await meetingOffices(marketer)).map((o) => [o.id, o.runs])).toEqual([[LAU, false]]);
    expect((await meetingOffices(mcvp)).map((o) => o.id)).toEqual([AUB, LAU, MC]);
  });

  it("shows members the meetings they are expected at, and leaders all of them", async () => {
    expect((await listMeetings(financer, LAU, true, now)).map((m) => m.title)).toEqual(["General assembly"]);
    expect((await listMeetings(lauMxp, LAU, true, now)).map((m) => m.title).sort()).toEqual(["General assembly", "Marketing weekly"]);
    expect((await listMeetings(lauMxp, LAU, false, now)).map((m) => m.title)).toEqual(["Leadership"]);
    await expect(listMeetings(aubMxp, LAU, false, now)).rejects.toThrow(Forbidden);
    expect(await getMeeting(financer, teamMeeting, now)).toBeNull();
    expect((await getMeeting(financer, assembly, now))?.invites).toEqual([]);
  });

  it("shows each person their next meeting", async () => {
    expect((await nextMeeting(marketingTl, now))?.title).toBe("Leadership");
    expect(await nextMeeting(marketer, now)).toBeNull();
  });
});

describe("attendance", () => {
  it("is taken by people who run meetings, within two weeks", async () => {
    await markAttendance(lauMxp, assembly, new Map([[5, "PRESENT"], [6, "ABSENT"], [4, "LATE"], [99, "PRESENT"]]), now);
    const sheet = (await getMeeting(lcp, assembly, now))!;
    expect(sheet.invites.filter((i) => i.mark).map((i) => [i.fullName, i.mark])).toEqual([
      ["Mira Aoun", "PRESENT"],
      ["Omar Fakhoury", "ABSENT"],
      ["Tala Saab", "LATE"],
    ]);
    await expect(markAttendance(marketer, assembly, new Map([[5, "ABSENT"]]), now)).rejects.toThrow(Forbidden);
    await expect(markAttendance(lauMxp, leaders, new Map([[4, "PRESENT"]]), now)).rejects.toThrow(Forbidden);
    await expect(markAttendance(lauMxp, assembly, new Map([[5, "ABSENT"]]), new Date("2026-12-26T09:00:00Z"))).rejects.toThrow(Forbidden);
  });

  it("clears a mark, and keeps marked people on the list", async () => {
    await markAttendance(lauMxp, assembly, new Map([[6, null]]), now);
    await removeInvite(lauMxp, assembly, 5);
    await removeInvite(lauMxp, assembly, 6);
    const names = (await getMeeting(lcp, assembly, now))!.invites.map((i) => i.fullName);
    expect(names).toContain("Mira Aoun");
    expect(names).not.toContain("Omar Fakhoury");
  });

  it("adds current members only", async () => {
    await addInvite(lauMxp, assembly, 6, now);
    await expect(addInvite(lauMxp, assembly, 8, now)).rejects.toThrow(Forbidden);
    await expect(addInvite(lauMxp, assembly, 7, now)).rejects.toThrow(Forbidden);
  });

  it("edits details, keeps who is expected, and closes attendance when cancelled", async () => {
    await updateMeeting(marketingTl, teamMeeting, input({ title: "Marketing sync", audience: "ALL", team: null }));
    const m = (await getMeeting(lcp, teamMeeting, now))!;
    expect(m).toMatchObject({ title: "Marketing sync", audience: "TEAM", team: "marketing" });
    await cancelMeeting(lcp, leaders, "ONE", now);
    expect(await getMeeting(lcp, leaders, now)).toMatchObject({ canEdit: false, canMark: false });
    await expect(updateMeeting(lcp, leaders, input())).rejects.toThrow(Forbidden);
    expect(await nextMeeting(marketingTl, now)).toBeNull();
  });
});

describe("hours", () => {
  it("counts meetings attended and confirmed logs", async () => {
    await logHours(marketer, { workedOn: "2026-12-05", hours: 2.5, what: "Sponsor calls", category: "PROJECT" });
    await logHours(marketer, { workedOn: "2026-12-06", hours: 1, what: "Flyers", category: "EVENT" });
    const summary = (await hoursSummary(5, "26.27", now))!;
    expect(summary).toMatchObject({ total: 2, fromMeetings: 2, confirmed: 0, pending: 3.5, rate: 100 });
  });

  it("goes to the member's team leader, the VP of their function, the LCP and people leads", async () => {
    expect((await hoursToConfirm(marketingTl)).map((l) => l.what).sort()).toEqual(["Flyers", "Sponsor calls"]);
    expect(await hoursToConfirm(lcp)).toHaveLength(2);
    expect(await hoursToConfirm(lauMxp)).toHaveLength(2);
    expect(await hoursToConfirm(mcvp)).toHaveLength(2);
    expect(await hoursToConfirm(financer)).toEqual([]);
    expect(await hoursToConfirm(aubMxp)).toEqual([]);
  });

  it("confirms or declines once, never your own", async () => {
    const [flyers, calls] = await hoursToConfirm(marketingTl).then((l) => [l.find((x) => x.what === "Flyers")!, l.find((x) => x.what === "Sponsor calls")!]);
    await expect(decideHours(financer, calls.id, true, null, now)).rejects.toThrow(Forbidden);
    await decideHours(marketingTl, calls.id, true, "ignored", now);
    await decideHours(lcp, flyers.id, false, "That was the event team.", now);
    await expect(decideHours(lcp, flyers.id, true, null, now)).rejects.toThrow(Forbidden);
    await logHours(marketingTl, { workedOn: "2026-12-07", hours: 3, what: "Planning", category: "ADMIN" });
    const own = (await hoursToConfirm(lcp)).find((l) => l.what === "Planning")!;
    await expect(decideHours(marketingTl, own.id, true, null, now)).rejects.toThrow(Forbidden);
    const summary = (await hoursSummary(5, "26.27", now))!;
    expect(summary).toMatchObject({ total: 4.5, confirmed: 2.5, pending: 0 });
    expect(summary.logs.find((l) => l.what === "Flyers")).toMatchObject({ status: "DECLINED", note: "That was the event team.", decidedBy: "Nour Khalil" });
    expect(summary.logs.find((l) => l.what === "Sponsor calls")?.note).toBeNull();
  });

  it("lets members delete only their own pending hours", async () => {
    await logHours(financer, { workedOn: "2026-12-08", hours: 1, what: "Budget", category: "ADMIN" });
    const [mine] = (await hoursSummary(6, "26.27", now))!.logs;
    await expect(deleteHours(marketer, mine.id)).rejects.toThrow(Forbidden);
    await deleteHours(financer, mine.id);
    const [confirmed] = (await hoursSummary(5, "26.27", now))!.logs.filter((l) => l.status === "CONFIRMED");
    await expect(deleteHours(marketer, confirmed.id)).rejects.toThrow(Forbidden);
  });
});

describe("away", () => {
  it("shows a member's away days to the people who plan meetings", async () => {
    await addAway(marketer, { startsOn: new Date("2026-12-14"), endsOn: new Date("2026-12-28"), reason: "EXAMS", note: "Finals" });
    await addAway(financer, { startsOn: new Date("2027-03-01"), endsOn: new Date("2027-03-05"), reason: "TRAVEL", note: null });
    expect((await myAway(marketer, now)).map((a) => a.reason)).toEqual(["EXAMS"]);
    expect((await awaySoon(lauMxp, LAU, now)).map((a) => [a.fullName, a.note])).toEqual([["Mira Aoun", "Finals"]]);
    expect(await awaySoon(marketer, LAU, now)).toEqual([]);
    const later = await createMeeting(lauMxp, LAU, input({ startsAt: new Date("2026-12-17T16:00:00Z"), endsAt: new Date("2026-12-17T17:00:00Z") }), now);
    expect((await getMeeting(lauMxp, later, now))!.invites.find((i) => i.fullName === "Mira Aoun")?.away).toBe("EXAMS");
  });

  it("lets members delete only their own", async () => {
    const [mine] = await myAway(financer, now);
    await expect(deleteAway(marketer, mine.id)).rejects.toThrow(Forbidden);
    await deleteAway(financer, mine.id);
  });
});

describe("series", () => {
  const week = (n: number, hour = 16) => ({ startsAt: new Date(Date.UTC(2026, 11, 17 + 7 * n, hour)), endsAt: new Date(Date.UTC(2026, 11, 17 + 7 * n, hour + 1)) });
  let ids: string[];
  const series = async () =>
    (await t.prisma.meeting.findMany({ where: { officeId: AUB }, include: { invites: true }, orderBy: { startsAt: "asc" } })).map((m) => ({
      title: m.title,
      startsAt: m.startsAt.toISOString(),
      cancelled: Boolean(m.cancelledAt),
      people: m.invites.map((i) => i.personId),
    }));

  it("plans a meeting for each date, each with its own people expected", async () => {
    const first = await createMeeting(aubMxp, AUB, input({ title: "AUB weekly", ...week(0), repeats: [week(1), week(2), week(3)] }), now);
    ids = (await t.prisma.meeting.findMany({ where: { officeId: AUB }, orderBy: { startsAt: "asc" } })).map((m) => m.id);
    expect(ids[0]).toBe(first);
    expect(new Set((await t.prisma.meeting.findMany({ where: { officeId: AUB } })).map((m) => m.seriesId)).size).toBe(1);
    expect((await series()).map((m) => m.people)).toEqual([[7], [7], [7], [7]]);
    expect((await getMeeting(aubMxp, ids[2], now))?.series).toEqual({ number: 3, of: 4 });
    expect((await getMeeting(lcp, assembly, now))?.series).toBeNull();
  });

  it("edits one meeting, or this and the later ones by the same days and new times", async () => {
    await updateMeeting(aubMxp, ids[0], input({ title: "Moved once", ...week(0, 15), scope: "ONE" }), now);
    const moved = { startsAt: new Date("2026-12-25T15:30:00Z"), endsAt: new Date("2026-12-25T17:00:00Z") };
    await updateMeeting(aubMxp, ids[1], input({ title: "AUB Friday", ...moved, scope: "LATER" }), now);
    expect((await series()).map((m) => [m.title, m.startsAt])).toEqual([
      ["Moved once", "2026-12-17T15:00:00.000Z"],
      ["AUB Friday", "2026-12-25T15:30:00.000Z"],
      ["AUB Friday", "2027-01-01T15:30:00.000Z"],
      ["AUB Friday", "2027-01-08T15:30:00.000Z"],
    ]);
    expect((await t.prisma.meeting.findUnique({ where: { id: ids[3] } }))?.endsAt).toEqual(new Date("2027-01-08T17:00:00Z"));
  });

  it("removes and adds people from this meeting on, leaving earlier ones", async () => {
    await removeInvite(aubMxp, ids[1], 7, now);
    expect((await series()).map((m) => m.people)).toEqual([[7], [], [], []]);
    await addInvite(aubMxp, ids[2], 7, now);
    expect((await series()).map((m) => m.people)).toEqual([[7], [], [7], [7]]);
  });

  it("cancels one meeting, or this and the later ones not yet cancelled", async () => {
    await cancelMeeting(aubMxp, ids[3], "ONE", now);
    await updateMeeting(aubMxp, ids[2], input({ title: "Cancelled stays", ...week(2), scope: "LATER" }), now);
    expect((await series())[3]).toMatchObject({ title: "AUB Friday", cancelled: true });
    await cancelMeeting(aubMxp, ids[1], "LATER", new Date("2026-12-26T09:00:00Z"));
    expect((await series()).map((m) => m.cancelled)).toEqual([false, true, true, true]);
    await expect(cancelMeeting(financer, ids[0], "LATER", now)).rejects.toThrow(Forbidden);
  });
});

describe("your data", () => {
  it("includes attendance, hours and away days, and deletes them on request", async () => {
    const data = await exportMyData(marketer);
    expect(data.meetings).toEqual(expect.arrayContaining([expect.objectContaining({ mark: "PRESENT" })]));
    expect(data.hours).toHaveLength(2);
    expect(data.away).toHaveLength(1);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [5], now));
    expect(await t.prisma.meetingInvite.count({ where: { personId: 5 } })).toBe(0);
    expect(await t.prisma.hourLog.count({ where: { personId: 5 } })).toBe(0);
    expect(await t.prisma.awayPeriod.count({ where: { personId: 5 } })).toBe(0);
  });

  it("keeps meetings, marks and confirmations a leader made, without their name", async () => {
    const meetings = await t.prisma.meeting.count();
    const by3 = { meetings: await t.prisma.meeting.count({ where: { createdById: 3 } }), marks: await t.prisma.meetingInvite.count({ where: { markedById: 3 } }) };
    expect(by3.meetings).toBeGreaterThan(0);
    expect(by3.marks).toBeGreaterThan(0);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [3], now));
    expect(await t.prisma.meeting.count()).toBe(meetings);
    expect(await t.prisma.meeting.count({ where: { createdById: 3 } })).toBe(0);
    expect(await t.prisma.meetingInvite.count({ where: { markedById: 3 } })).toBe(0);
    expect(await t.prisma.hourLog.count({ where: { decidedById: 3 } })).toBe(0);
  });
});
