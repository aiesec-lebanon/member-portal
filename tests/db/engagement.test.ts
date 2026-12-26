import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { announceOffices, createAnnouncement, deleteAnnouncement, listAnnouncements, myAnnouncements } from "@/lib/data/announcements";
import { badgesOf, myBadge, myBadges } from "@/lib/data/badges";
import { driftList, logCheckIn, personCheckIns } from "@/lib/data/checkins";
import { issueLetter, myLetter, verifyLetter } from "@/lib/data/letters";
import { exportMyData } from "@/lib/data/privacy";
import { answerPulse, closePulse, listPulses, openPulse, pulsesToAnswer } from "@/lib/data/pulse";
import { deleteRecognition, giveRecognition, personRecognition, recognisable, recognitionWall } from "@/lib/data/recognition";
import type { AnnouncementInput } from "@/lib/engagement/inputs";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-12-12T09:00:00Z");
const DAY = 86_400_000;
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lcp: Actor, lauMxp: Actor, marketingTl: Actor, marketer: Actor, financer: Actor, aubMxp: Actor;

const post = (overrides: Partial<AnnouncementInput> = {}): AnnouncementInput => ({
  title: "Info session on Thursday",
  body: "Bring a friend who wants to join.",
  link: null,
  audience: "ALL",
  team: null,
  endsOn: new Date("2026-12-20"),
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
    { id: 5, name: "Mira Aoun", office: LAU, title: "Team Member", role: "TM", fn: "Marketing", startsOn: "2025-07-01" },
    { id: 6, name: "Omar Fakhoury", office: LAU, title: "Team Member", role: "TM", fn: "Finance" },
    { id: 7, name: "Rana Saleh", office: AUB, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 8, name: "Karim Nassar", office: LAU, title: "Team Member", role: "TM", fn: "Marketing", endsOn: "2026-11-30" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name, lastActiveAt: new Date(now.getTime() - 2 * DAY) } });
    await t.prisma.position.create({
      data: {
        id: p.id * 10,
        personId: p.id,
        officeId: p.office,
        title: p.title,
        roleName: p.role,
        function: p.fn,
        startsOn: new Date(p.startsOn ?? "2026-07-01"),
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

describe("announcements", () => {
  it("are posted by leaders of the committee, or by MC members anywhere", async () => {
    expect((await announceOffices(lcp)).map((o) => o.id)).toEqual([LAU]);
    expect((await announceOffices(mcvp)).map((o) => o.id)).toEqual([AUB, LAU, MC]);
    expect(await announceOffices(marketer)).toEqual([]);
    await expect(createAnnouncement(marketer, LAU, post())).rejects.toBeInstanceOf(Forbidden);
    await expect(createAnnouncement(lcp, AUB, post())).rejects.toBeInstanceOf(Forbidden);
  });

  it("reach the committee, one team or its leaders, until their last day", async () => {
    await createAnnouncement(lcp, LAU, post({ title: "Everyone" }));
    await createAnnouncement(lcp, LAU, post({ title: "Marketing only", audience: "TEAM", team: "Marketing" }));
    await createAnnouncement(lcp, LAU, post({ title: "Leaders only", audience: "LEADERS" }));
    await createAnnouncement(lcp, LAU, post({ title: "Last week", endsOn: new Date("2026-12-05") }));
    const titles = async (who: Actor) => (await myAnnouncements(who, now)).map((a) => a.title).sort();
    expect(await titles(marketer)).toEqual(["Everyone", "Marketing only"]);
    expect(await titles(financer)).toEqual(["Everyone"]);
    expect(await titles(marketingTl)).toEqual(["Everyone", "Leaders only", "Marketing only"]);
    expect(await titles(aubMxp)).toEqual([]);
  });

  it("show posters every one in their committee, with past ones apart", async () => {
    const mine = await listAnnouncements(lcp, now);
    expect(mine.active).toHaveLength(3);
    expect(mine.past.map((a) => a.title)).toEqual(["Last week"]);
    expect(mine.active.every((a) => a.canEdit && a.author === "Nour Khalil")).toBe(true);
    const theirs = await listAnnouncements(financer, now);
    expect(theirs.active.map((a) => a.title)).toEqual(["Everyone"]);
    const old = mine.past[0];
    await expect(deleteAnnouncement(financer, old.id)).rejects.toBeInstanceOf(Forbidden);
    await deleteAnnouncement(lauMxp, old.id);
    expect((await listAnnouncements(lcp, now)).past).toEqual([]);
  });
});

describe("recognition", () => {
  it("goes to current members of a committee the giver is in; MC members reach everyone", async () => {
    const lau = (await recognisable(marketer, now)).flatMap((o) => o.people.map((p) => p.id));
    expect(lau).toEqual([2, 6, 3, 4]);
    expect((await recognisable(mcvp, now)).map((o) => o.officeId)).toEqual([AUB, LAU]);
    await expect(giveRecognition(marketer, { receiverId: 7, value: "LIVING_DIVERSITY", message: "Thanks" }, now)).rejects.toBeInstanceOf(Forbidden);
    await expect(giveRecognition(marketer, { receiverId: 8, value: "LIVING_DIVERSITY", message: "Thanks" }, now)).rejects.toBeInstanceOf(Forbidden);
    await expect(giveRecognition(marketer, { receiverId: 5, value: "LIVING_DIVERSITY", message: "Me" }, now)).rejects.toBeInstanceOf(Forbidden);
  });

  it("shows in the receiver's committee and to the two people involved", async () => {
    await giveRecognition(marketer, { receiverId: 6, value: "STRIVING_FOR_EXCELLENCE", message: "The budget was spotless." }, now);
    await giveRecognition(mcvp, { receiverId: 7, value: "ACTIVATING_LEADERSHIP", message: "Great conference." }, now);
    const rec = await t.prisma.recognition.findFirstOrThrow({ where: { receiverId: 7 } });
    expect(rec.officeId).toBe(AUB);
    expect((await recognitionWall(lcp)).map((r) => r.receiver)).toEqual(["Omar Fakhoury"]);
    expect((await recognitionWall(mcvp)).map((r) => r.receiver)).toEqual(["Rana Saleh"]);
    expect((await recognitionWall(aubMxp)).map((r) => r.giver)).toEqual(["Hala Itani"]);
    expect((await personRecognition(aubMxp, 6)).length).toBe(0);
    expect((await personRecognition(lcp, 6)).length).toBe(1);
  });

  it("can be removed by the giver or the receiver only", async () => {
    const [r] = await recognitionWall(financer);
    expect(r.canDelete).toBe(true);
    await expect(deleteRecognition(lcp, r.id)).rejects.toBeInstanceOf(Forbidden);
    await deleteRecognition(financer, r.id);
    expect(await recognitionWall(lcp)).toEqual([]);
  });
});

describe("membership letters", () => {
  it("save what they said under a code anyone can check", async () => {
    const code = await issueLetter(marketer, now);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
    const letter = await verifyLetter(code);
    expect(letter).toEqual({
      issuedAt: now,
      fullName: "Mira Aoun",
      roles: [{ title: "Team Member", committee: "AIESEC in LAU", from: "2025-07-01", to: null }],
    });
    expect((await myLetter(marketer, code))?.snapshot.hours).toBe(0);
    expect(await myLetter(financer, code)).toBeNull();
    expect((await myLetter(marketer, code))?.code).toBe(code);
    expect(await verifyLetter("ABCDEFGHJKLM")).toBeNull();
  });
});

describe("check-ins", () => {
  it("flag two absences in a row and long silences, then quiet down after a check-in", async () => {
    for (const [i, day] of ["2026-12-01", "2026-12-08"].entries()) {
      await t.prisma.meeting.create({
        data: {
          officeId: LAU,
          title: `Assembly ${i}`,
          kind: "GENERAL_ASSEMBLY",
          startsAt: new Date(`${day}T16:00:00Z`),
          endsAt: new Date(`${day}T18:00:00Z`),
          place: "Room 204",
          audience: "ALL",
          invites: {
            create: [
              { personId: 5, mark: "ABSENT", markedAt: now },
              { personId: 6, mark: "PRESENT", markedAt: now },
            ],
          },
        },
      });
    }
    await t.prisma.person.update({ where: { id: 4 }, data: { lastActiveAt: new Date(now.getTime() - 40 * DAY) } });
    await expect(driftList(marketer, LAU, now)).rejects.toBeInstanceOf(Forbidden);
    const list = await driftList(lauMxp, LAU, now);
    expect(list.flagged.map((m) => [m.fullName, m.reasons])).toEqual([
      ["Mira Aoun", ["Absent from the last 2 meetings"]],
      ["Tala Saab", ["No sign-in for 40 days"]],
    ]);
    await expect(logCheckIn(lauMxp, 7, LAU, "Talked", now)).rejects.toThrow();
    await logCheckIn(lauMxp, 5, LAU, "Exams until the 20th; back after.", now);
    const after = await driftList(lauMxp, LAU, now);
    expect(after.flagged.map((m) => m.fullName)).toEqual(["Tala Saab"]);
    expect(after.recent.map((c) => [c.fullName, c.by])).toEqual([["Mira Aoun", "Rami Khoury"]]);
  });

  it("show on the person page only to people who check in with that committee", async () => {
    expect(await personCheckIns(aubMxp, 5, now)).toBeNull();
    expect(await personCheckIns(financer, 5, now)).toBeNull();
    const seen = await personCheckIns(lcp, 5, now);
    expect(seen?.notes.map((n) => n.note)).toEqual(["Exams until the 20th; back after."]);
    expect(seen?.canLog.map((o) => o?.id)).toEqual([LAU]);
  });

  it("count towards badges along with meetings, recognition and terms", async () => {
    await giveRecognition(lcp, { receiverId: 6, value: "DEMONSTRATING_INTEGRITY", message: "Honest numbers." }, now);
    expect((await badgesOf(6, now)).map((b) => b.label)).toEqual(["First meeting"]);
    expect((await badgesOf(5, now)).map((b) => b.label)).toEqual(["2 terms"]);
    const giver = await myBadges(2, now);
    expect(giver.earned.map((b) => b.label)).toContain("First shout-out");
    expect(giver.next).toContainEqual(expect.objectContaining({ key: "shoutouts", label: "10 shout-outs", have: 1, need: 10 }));
  });

  it("can be shared only by the person who earned them", async () => {
    expect(await myBadge(actor(5), "terms", now)).toEqual({ badge: expect.objectContaining({ key: "terms", label: "2 terms" }), name: "Mira Aoun" });
    expect(await myBadge(actor(5), "meetings", now)).toBeNull();
    expect(await myBadge(actor(6), "terms", now)).toBeNull();
  });
});

describe("pulse checks", () => {
  let pulseId: string;

  it("open one at a time for a committee", async () => {
    await expect(openPulse(marketer, LAU, 7, now)).rejects.toBeInstanceOf(Forbidden);
    expect(await openPulse(lauMxp, LAU, 7, now)).toEqual({});
    expect(await openPulse(lcp, LAU, 3, now)).toEqual({ error: "A pulse is already open for this committee." });
    pulseId = (await t.prisma.pulse.findFirstOrThrow({ where: { officeId: LAU } })).id;
    expect((await pulsesToAnswer(marketer, now)).map((p) => p.committee)).toEqual(["AIESEC in LAU"]);
    expect(await pulsesToAnswer(aubMxp, now)).toEqual([]);
  });

  it("take one answer per member, with their name", async () => {
    await expect(answerPulse(aubMxp, pulseId, { score: 5 }, now)).rejects.toBeInstanceOf(Forbidden);
    await answerPulse(marketer, pulseId, { score: 2, comment: "Too many meetings" }, now);
    await answerPulse(marketer, pulseId, { score: 5 }, now);
    expect(await t.prisma.pulseAnswer.findMany({ where: { pulseId }, select: { personId: true, score: true } })).toEqual([{ personId: 5, score: 2 }]);
    expect(await pulsesToAnswer(marketer, now)).toEqual([]);
  });

  it("show each answer by name, lowest first, and who hasn't answered", async () => {
    expect(await listPulses(lauMxp, LAU, now).then(([p]) => p)).toMatchObject({
      open: true,
      count: 1,
      results: { count: 1, average: 2 },
      answers: [{ name: "Mira Aoun", score: 2, comment: "Too many meetings" }],
      notAnswered: ["Nour Khalil", "Omar Fakhoury", "Rami Khoury", "Tala Saab"],
    });
    for (const who of [lcp, lauMxp, marketingTl, financer]) await answerPulse(who, pulseId, { score: 4 }, now);
    const [p] = await listPulses(lauMxp, LAU, now);
    expect(p).toMatchObject({ count: 5, results: { count: 5, average: 3.6, spread: [0, 1, 0, 4, 0] }, notAnswered: [] });
    expect(p.answers.map((a) => a.name)).toEqual(["Mira Aoun", "Nour Khalil", "Omar Fakhoury", "Rami Khoury", "Tala Saab"]);
    const later = new Date(now.getTime() + 3_600_000);
    await closePulse(lauMxp, pulseId, later);
    expect((await listPulses(lauMxp, LAU, later))[0].open).toBe(false);
    await expect(answerPulse(aubMxp, pulseId, { score: 3 }, later)).rejects.toBeInstanceOf(Forbidden);
    expect(await openPulse(lcp, LAU, 3, later)).toEqual({});
  });
});

describe("your data", () => {
  it("includes recognition, letters, check-ins and pulse answers, and a deletion request removes them", async () => {
    const data = await exportMyData(marketer);
    expect(data.letters).toHaveLength(1);
    expect(data.checkIns.map((c) => c.note)).toEqual(["Exams until the 20th; back after."]);
    expect(data.pulsesAnswered).toEqual([expect.objectContaining({ answer: "Could be better", comment: "Too many meetings" })]);
    expect(data.recognition).toEqual([]);
    expect((await exportMyData(financer)).recognition).toHaveLength(1);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [5, 6], now));
    for (const count of [
      t.prisma.recognition.count({ where: { OR: [{ giverId: { in: [5, 6] } }, { receiverId: { in: [5, 6] } }] } }),
      t.prisma.letter.count({ where: { personId: 5 } }),
      t.prisma.checkIn.count({ where: { personId: 5 } }),
      t.prisma.pulseResponder.count({ where: { personId: { in: [5, 6] } } }),
    ])
      expect(await count).toBe(0);
    expect(await t.prisma.pulseAnswer.count()).toBe(3);
  });
});
