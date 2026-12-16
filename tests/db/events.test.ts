import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { addAttendees, cancelEvent, changeAttendees, createEvent, eventFacts, eventsOf, getEvent, homeEvents, listEvents, updateEvent } from "@/lib/data/events";
import { letterPreview } from "@/lib/data/letters";
import { exportMyData } from "@/lib/data/privacy";
import type { EventInput } from "@/lib/events/inputs";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const DAY = 86_400_000;
const now = new Date("2026-12-16T09:00:00Z");
const later = (days: number) => new Date(now.getTime() + days * DAY);
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lcp: Actor, lcvp: Actor, member: Actor, aubMxp: Actor, aubMember: Actor;

const input = (overrides: Partial<EventInput> = {}): EventInput => ({
  officeId: LAU,
  title: "Winter social",
  kind: "SOCIAL",
  startsAt: later(-1),
  endsAt: new Date(later(-1).getTime() + 3 * 3_600_000),
  place: "Byblos",
  link: null,
  about: null,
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
    { id: 3, name: "Tala Saab", office: LAU, title: "LCVP Marketing", role: "LCVP", fn: "Marketing" },
    { id: 4, name: "Mira Aoun", office: LAU, title: "Team Member", role: "TM", fn: "Marketing" },
    { id: 5, name: "Rana Saleh", office: AUB, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 6, name: "Nadia Haddad", office: AUB, title: "Team Member", role: "TM", fn: "Marketing" },
    { id: 7, name: "Karim Nassar", office: LAU, title: "Team Member", role: "TM", fn: "Marketing", endsOn: "2026-11-30" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name } });
    await t.prisma.position.create({
      data: { id: p.id * 10, personId: p.id, officeId: p.office, title: p.title, roleName: p.role, function: p.fn, startsOn: new Date("2026-07-01"), endsOn: new Date(p.endsOn ?? "2027-06-30") },
    });
  }
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lcp = actor(2, g("MEMBER", LAU, "Presidency"), g("LCP", LAU, "Presidency"));
  lcvp = actor(3, g("MEMBER", LAU, "Marketing"), g("LCVP", LAU, "Marketing"));
  member = actor(4, g("MEMBER", LAU, "Marketing"));
  aubMxp = actor(5, g("MEMBER", AUB, "Member Experience"), g("LCVP", AUB, "Member Experience"));
  aubMember = actor(6, g("MEMBER", AUB, "Marketing"));
});

afterAll(async () => {
  await t.stop();
});

let social: string, conference: string, infoSession: string;
const names = (list: { fullName: string }[]) => list.map((p) => p.fullName);

describe("creating events", () => {
  it("lets LC and MC leaders create events where their right reaches", async () => {
    social = await createEvent(lcvp, input());
    conference = await createEvent(mcvp, input({ officeId: MC, title: "National conference", kind: "CONFERENCE", startsAt: later(-2), endsAt: later(1) }));
    infoSession = await createEvent(aubMxp, input({ officeId: AUB, title: "Info session", kind: "INFO_SESSION", startsAt: later(5), endsAt: new Date(later(5).getTime() + 3_600_000) }));
    await expect(createEvent(lcvp, input({ officeId: AUB }))).rejects.toThrow(Forbidden);
    await expect(createEvent(lcvp, input({ officeId: MC }))).rejects.toThrow(Forbidden);
    await expect(createEvent(member, input())).rejects.toThrow(Forbidden);
  });

  it("lets the creator edit, but not move it to a committee they can't host for", async () => {
    await updateEvent(lcvp, social, input({ title: "Winter social night" }));
    expect((await getEvent(lcvp, social, now))!.title).toBe("Winter social night");
    await expect(updateEvent(lcvp, social, input({ officeId: AUB }))).rejects.toThrow(Forbidden);
    await expect(updateEvent(member, social, input())).rejects.toThrow(Forbidden);
  });

  it("shows members their LC's and the MC's events, not another LC's", async () => {
    const titles = async (a: Actor, past: boolean) => (await listEvents(a, { past }, now)).map((e) => e.title);
    expect(await titles(member, false)).toEqual(["National conference"]);
    expect(await titles(member, true)).toEqual(["Winter social night"]);
    expect(await titles(aubMember, false)).toEqual(["National conference", "Info session"]);
    expect(await getEvent(aubMember, social, now)).toBeNull();
    expect(await titles(mcvp, false)).toEqual(["National conference", "Info session"]);
  });
});

describe("marking who took part", () => {
  it("lets the LCP mark at their LC's event; an LCVP who created it can't", async () => {
    const e = (await getEvent(lcp, social, now))!;
    expect(e.markOpen).toBe(true);
    expect(names(e.addable)).toEqual(["Mira Aoun", "Nour Khalil", "Tala Saab"]);
    expect(await addAttendees(lcp, social, [4, 3], "ATTENDED", now)).toBe(2);
    await changeAttendees(lcp, social, new Map([[3, "ORGANISED"]]), now);
    const byCreator = (await getEvent(lcvp, social, now))!;
    expect(byCreator).toMatchObject({ canEdit: true, canMark: false, seesList: true });
    expect(byCreator.attendees.map((a) => [a.fullName, a.part, a.committee])).toEqual([
      ["Mira Aoun", "ATTENDED", "AIESEC in LAU"],
      ["Tala Saab", "ORGANISED", "AIESEC in LAU"],
    ]);
    await expect(addAttendees(lcvp, social, [2], "ATTENDED", now)).rejects.toThrow(Forbidden);
  });

  it("doesn't let anyone mark people who aren't current members of their committees", async () => {
    await expect(addAttendees(lcp, social, [7], "ATTENDED", now)).rejects.toThrow(Forbidden);
    await expect(addAttendees(lcp, social, [6], "ATTENDED", now)).rejects.toThrow(Forbidden);
    await expect(addAttendees(aubMxp, social, [6], "ATTENDED", now)).rejects.toThrow(Forbidden);
  });

  it("at an MC event lets LC markers handle only their own members", async () => {
    const byAub = (await getEvent(aubMxp, conference, now))!;
    expect(byAub.canMark).toBe(true);
    expect(names(byAub.addable)).toEqual(["Nadia Haddad", "Rana Saleh"]);
    await addAttendees(aubMxp, conference, [6], "ATTENDED", now);
    await expect(addAttendees(aubMxp, conference, [4], "ATTENDED", now)).rejects.toThrow(Forbidden);
    await addAttendees(mcvp, conference, [4, 2], "ATTENDED", now);
    await addAttendees(mcvp, conference, [3], "FACILITATED", now);
    await expect(changeAttendees(aubMxp, conference, new Map([[4, null]]), now)).rejects.toThrow(Forbidden);
    await changeAttendees(aubMxp, conference, new Map([[6, "ORGANISED"]]), now);
    const seen = (await getEvent(aubMxp, conference, now))!.attendees;
    expect(seen.filter((a) => a.handled).map((a) => a.fullName)).toEqual(["Nadia Haddad"]);
    await changeAttendees(mcvp, conference, new Map([[2, null]]), now);
    expect((await getEvent(mcvp, conference, now))!.took).toBe(3);
  });

  it("shows members the count and their own part, not the list", async () => {
    const e = (await getEvent(member, conference, now))!;
    expect(e).toMatchObject({ took: 3, myPart: "ATTENDED", seesList: false, canMark: false, attendees: [], addable: [] });
    expect((await listEvents(member, { past: false }, now))[0]).toMatchObject({ took: 3, mine: "ATTENDED" });
  });

  it("opens at the start, closes 30 days after the end, and stays shut once cancelled", async () => {
    expect((await getEvent(aubMxp, infoSession, now))!.markOpen).toBe(false);
    await expect(addAttendees(aubMxp, infoSession, [6], "ATTENDED", now)).rejects.toThrow(Forbidden);
    await expect(addAttendees(lcp, social, [2], "ATTENDED", later(31))).rejects.toThrow(Forbidden);
    await cancelEvent(aubMxp, infoSession, now);
    await expect(addAttendees(aubMxp, infoSession, [6], "ATTENDED", later(6))).rejects.toThrow(Forbidden);
    await expect(cancelEvent(aubMxp, infoSession, now)).rejects.toThrow(Forbidden);
  });
});

describe("the journey", () => {
  it("lists someone's events with whether the viewer can open each", async () => {
    const mine = await eventsOf(member, 4);
    expect(mine.map((e) => [e.title, e.part, e.host, e.open])).toEqual([
      ["Winter social night", "ATTENDED", "AIESEC in LAU", true],
      ["National conference", "ATTENDED", "Member Committee", true],
    ]);
    expect((await eventsOf(aubMember, 3)).map((e) => [e.title, e.open])).toEqual([
      ["Winter social night", false],
      ["National conference", true],
    ]);
  });

  it("counts events and the ones they organised or facilitated", async () => {
    expect(await eventFacts(4)).toEqual({ total: 2, led: [] });
    const tala = await eventFacts(3);
    expect(tala.total).toBe(2);
    expect(tala.led.map((e) => [e.title, e.part])).toEqual([
      ["Winter social night", "ORGANISED"],
      ["National conference", "FACILITATED"],
    ]);
  });

  it("puts the count and the events they led on the membership letter", async () => {
    const letter = await letterPreview(lcvp, now);
    expect(letter.events).toBe(2);
    expect(letter.led?.map((e) => [e.title, e.committee, e.part])).toEqual([
      ["Winter social night", "AIESEC in LAU", "ORGANISED"],
      ["National conference", "Member Committee", "FACILITATED"],
    ]);
  });

  it("puts the next events on Home, and ended ones nobody marked for markers", async () => {
    const quiet = await createEvent(lcvp, input({ title: "Training day", kind: "TRAINING", startsAt: later(-4), endsAt: later(-3) }));
    expect((await homeEvents(member, now)).next.map((e) => e.title)).toEqual(["National conference"]);
    expect((await homeEvents(lcp, now)).toMark).toBe(1);
    expect((await homeEvents(mcvp, now)).toMark).toBe(1);
    expect((await homeEvents(aubMxp, now)).toMark).toBe(0);
    expect((await homeEvents(lcvp, now)).toMark).toBe(0);
    await addAttendees(lcp, quiet, [4], "ATTENDED", now);
    expect((await homeEvents(lcp, now)).toMark).toBe(0);
  });
});

describe("personal data", () => {
  it("exports the events someone took part in and removes them on erasure", async () => {
    const data = await exportMyData(member);
    expect(data.events.map((e) => [e.title, e.part])).toEqual([
      ["Winter social night", "ATTENDED"],
      ["National conference", "ATTENDED"],
      ["Training day", "ATTENDED"],
    ]);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [4], now));
    expect(await t.prisma.eventAttendee.count({ where: { personId: 4 } })).toBe(0);
  });

  it("keeps events and marks a leader made, without their name", async () => {
    const events = await t.prisma.event.count();
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [3, 2], now));
    expect(await t.prisma.event.count()).toBe(events);
    expect(await t.prisma.event.count({ where: { createdById: 3 } })).toBe(0);
    expect(await t.prisma.eventAttendee.count({ where: { markedById: 2 } })).toBe(0);
  });
});
