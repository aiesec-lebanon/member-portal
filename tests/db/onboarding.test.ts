import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { getHandovers, saveHandover } from "@/lib/data/handovers";
import { getJourney, listJourneys, myJourneys, onboardingOffices, saveExitSurvey, setBuddy, setTaskDone } from "@/lib/data/onboarding";
import { addSetupTask, getJourneySetup, moveSetupTask, removeSetupTask } from "@/lib/data/onboarding-setup";
import { exportMyData } from "@/lib/data/privacy";
import { getPersonProfile } from "@/lib/data/profile";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { openJourneys } from "@/lib/jobs/journeys";
import { erasePersonalData } from "@/lib/jobs/retention";
import { DEFAULT_TASKS } from "@/lib/onboarding/defaults";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-12-12T09:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lauLcvp: Actor, lauTl: Actor, aubLcvp: Actor, lauMarketer: Actor, newcomer: Actor, leaver: Actor;

async function person(id: number, name: string, office: number, title: string, fn: string, startsOn: string, endsOn: string | null) {
  await t.prisma.person.upsert({ where: { id }, create: { id, fullName: name }, update: {} });
  await t.prisma.position.create({
    data: { id: id * 10 + (await t.prisma.position.count({ where: { personId: id } })), personId: id, officeId: office, title, function: fn, startsOn: day(startsOn), endsOn: endsOn ? day(endsOn) : null },
  });
}

const journeyOf = (personId: number, kind: "ONBOARDING" | "OFFBOARDING") =>
  t.prisma.journey.findFirstOrThrow({ where: { personId, kind }, include: { tasks: { orderBy: { sortOrder: "asc" } } } });

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  matrix = await t.prisma.accessRight.findMany();
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  await person(1, "Hala Itani", MC, "MCVP Member Experience", "Member Experience", "2026-07-01", "2027-06-30");
  await person(2, "Rami Khoury", LAU, "LCVP Member Experience", "Member Experience", "2026-07-01", "2027-06-30");
  await person(3, "Tala Saab", LAU, "Team Leader", "Member Experience", "2026-07-01", "2027-06-30");
  await person(4, "Rana Saleh", AUB, "LCVP Member Experience", "Member Experience", "2026-07-01", "2027-06-30");
  await person(5, "Mira Aoun", LAU, "Team Member", "Marketing", "2025-08-01", "2027-06-30");
  await person(6, "Lea Haddad", LAU, "Team Member", "Marketing", "2026-11-20", null);
  await person(7, "Karim Nassar", LAU, "Team Leader", "Marketing", "2025-07-01", "2026-12-01");
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lauLcvp = actor(2, g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience"));
  lauTl = actor(3, g("MEMBER", LAU, "Member Experience"), g("TEAM_LEADER", LAU, "Member Experience"));
  aubLcvp = actor(4, g("MEMBER", AUB, "Member Experience"), g("LCVP", AUB, "Member Experience"));
  lauMarketer = actor(5, g("MEMBER", LAU, "Marketing"));
  newcomer = actor(6, g("MEMBER", LAU, "Marketing"));
  leaver = { personId: 7, standing: "alumni", grants: [] };
});

afterAll(async () => {
  await t.stop();
});

describe("opening checklists", () => {
  it("opens one for a newcomer and one for a leaver, with the LC's tasks", async () => {
    expect(await openJourneys(t.prisma, now)).toEqual({ journeysOpened: 2, journeysClosed: 0 });
    const joining = await journeyOf(6, "ONBOARDING");
    expect(joining).toMatchObject({ officeId: LAU, startsOn: day("2026-11-20"), closedAt: null });
    expect(joining.tasks.map((x) => x.title)).toEqual(DEFAULT_TASKS.ONBOARDING.map((x) => x.title));
    expect(joining.tasks[0]).toMatchObject({ forWhom: "MEMBER", dueOn: day("2026-12-15"), link: "/app/profile/details" });
    const leaving = await journeyOf(7, "OFFBOARDING");
    expect(leaving).toMatchObject({ officeId: LAU, startsOn: day("2026-12-01") });
  });

  it("doesn't open them twice", async () => {
    expect(await openJourneys(t.prisma, now)).toEqual({ journeysOpened: 0, journeysClosed: 0 });
    expect(await t.prisma.journey.count()).toBe(2);
  });

  it("closes a leaver's checklist when they take a new role", async () => {
    await person(8, "Omar Fakhoury", AUB, "Team Member", "Finance", "2025-08-01", "2026-12-05");
    await openJourneys(t.prisma, now, [8]);
    await person(8, "Omar Fakhoury", AUB, "Team Leader", "Finance", "2027-01-01", null);
    expect(await openJourneys(t.prisma, now, [8])).toEqual({ journeysOpened: 0, journeysClosed: 1 });
    expect((await journeyOf(8, "OFFBOARDING")).closedAt).toEqual(now);
  });

  it("closes a newcomer's checklist if they leave", async () => {
    await person(9, "Nour Hamdan", AUB, "Team Member", "Finance", "2026-11-01", "2026-12-10");
    await t.prisma.journey.create({ data: { personId: 9, officeId: AUB, kind: "ONBOARDING", startsOn: day("2026-11-01") } });
    await openJourneys(t.prisma, now, [9]);
    expect((await journeyOf(9, "ONBOARDING")).closedAt).toEqual(now);
    expect((await journeyOf(9, "OFFBOARDING")).closedAt).toBeNull();
  });
});

describe("who sees a checklist", () => {
  it("lists newcomers and leavers to the LC's MXP team, with progress", async () => {
    const { rows, open } = await listJourneys(lauTl, LAU, "ONBOARDING", false, now);
    expect(rows).toEqual([expect.objectContaining({ fullName: "Lea Haddad", done: 0, total: DEFAULT_TASKS.ONBOARDING.length, overdue: 0, buddy: null })]);
    expect(open).toEqual({ ONBOARDING: 1, OFFBOARDING: 1 });
    expect((await listJourneys(mcvp, LAU, "OFFBOARDING", false, now)).rows.map((r) => r.fullName)).toEqual(["Karim Nassar"]);
  });

  it("keeps other LCs and other functions out", async () => {
    await expect(listJourneys(aubLcvp, LAU, "ONBOARDING", false, now)).rejects.toThrow(Forbidden);
    await expect(listJourneys(lauMarketer, LAU, "ONBOARDING", false, now)).rejects.toThrow(Forbidden);
    expect(await onboardingOffices(lauMarketer, "onboard.manage")).toEqual([]);
    expect((await onboardingOffices(mcvp, "onboard.manage")).map((o) => o.id)).toEqual([AUB, LAU, MC]);
    expect(await onboardingOffices(lauTl, "onboard.setup")).toEqual([]);
  });

  it("shows the checklist to the person, their buddy and the MXP team only", async () => {
    const { id } = await journeyOf(6, "ONBOARDING");
    expect(await getJourney(newcomer, id, now)).toMatchObject({ isSelf: true, canManage: false, buddyChoices: [] });
    expect(await getJourney(lauLcvp, id, now)).toMatchObject({ isSelf: false, canManage: true });
    expect(await getJourney(lauMarketer, id, now)).toBeNull();
    expect(await getJourney(aubLcvp, id, now)).toBeNull();
  });
});

describe("the person page", () => {
  it("lists someone's checklists for the people who run onboarding there", async () => {
    expect((await getPersonProfile(mcvp, 6, now))?.checklists).toEqual([expect.objectContaining({ kind: "ONBOARDING", finished: false, done: 0 })]);
    expect((await getPersonProfile(lauLcvp, 7, now))?.checklists).toEqual([expect.objectContaining({ kind: "OFFBOARDING" })]);
    const lauLcvpMarketing = actor(99, g("MEMBER", LAU, "Marketing"), g("LCVP", LAU, "Marketing"));
    expect((await getPersonProfile(lauLcvpMarketing, 6, now))?.checklists).toEqual([]);
  });
});

describe("ticking tasks", () => {
  it("lets the member tick their own tasks but not the MXP team's", async () => {
    const j = await journeyOf(6, "ONBOARDING");
    const mine = j.tasks.find((x) => x.forWhom === "MEMBER")!;
    const theirs = j.tasks.find((x) => x.forWhom === "MXP")!;
    await setTaskDone(newcomer, mine.id, true, now);
    expect((await t.prisma.journeyTask.findUniqueOrThrow({ where: { id: mine.id } })).doneById).toBe(6);
    await expect(setTaskDone(newcomer, theirs.id, true, now)).rejects.toThrow(Forbidden);
    await expect(setTaskDone(lauMarketer, mine.id, false, now)).rejects.toThrow(Forbidden);
    await setTaskDone(lauTl, theirs.id, true, now);
    const view = await getJourney(newcomer, j.id, now);
    expect(view?.tasks.find((x) => x.id === theirs.id)).toMatchObject({ canTick: false, doneBy: "Tala Saab" });
  });

  it("finishes the checklist with its last task, and reopens it when one is unticked", async () => {
    const j = await journeyOf(6, "ONBOARDING");
    for (const task of j.tasks) await setTaskDone(lauLcvp, task.id, true, now);
    expect((await journeyOf(6, "ONBOARDING")).closedAt).toEqual(now);
    expect((await listJourneys(lauLcvp, LAU, "ONBOARDING", true, now)).rows).toHaveLength(1);
    await setTaskDone(lauLcvp, j.tasks[0].id, false, now);
    expect((await journeyOf(6, "ONBOARDING")).closedAt).toBeNull();
  });
});

describe("buddies", () => {
  it("lets the MXP team pick a current member of the same LC", async () => {
    const { id } = await journeyOf(6, "ONBOARDING");
    const view = await getJourney(lauLcvp, id, now);
    expect(view?.buddyChoices.map((c) => c.fullName)).toEqual(["Mira Aoun", "Rami Khoury", "Tala Saab"]);
    await setBuddy(lauLcvp, id, 5, now);
    expect((await myJourneys(lauMarketer, now)).buddying).toEqual([expect.objectContaining({ fullName: "Lea Haddad" })]);
    expect(await getJourney(lauMarketer, id, now)).toMatchObject({ isSelf: false, canManage: false });
  });

  it("refuses the newcomer, people elsewhere, leavers and outsiders", async () => {
    const { id } = await journeyOf(6, "ONBOARDING");
    for (const buddy of [6, 4, 7]) await expect(setBuddy(lauLcvp, id, buddy, now)).rejects.toThrow(Forbidden);
    await expect(setBuddy(lauMarketer, id, 3, now)).rejects.toThrow(Forbidden);
    await setBuddy(lauLcvp, id, null, now);
  });
});

describe("leaving", () => {
  it("takes the exit survey from the leaver only, and shows it to the MXP team", async () => {
    const { id } = await journeyOf(7, "OFFBOARDING");
    await expect(saveExitSurvey(lauLcvp, id, { reason: "WORK", recommend: 3, comment: "" })).rejects.toThrow(Forbidden);
    await saveExitSurvey(leaver, id, { reason: "STUDIES", recommend: 8, comment: "Exams." });
    await saveExitSurvey(leaver, id, { reason: "STUDIES", recommend: 9, comment: "" });
    expect((await getJourney(lauLcvp, id, now))?.survey).toMatchObject({ reason: "STUDIES", recommend: 9, comment: null });
    expect((await listJourneys(lauLcvp, LAU, "OFFBOARDING", false, now)).rows[0].surveySent).toBe(true);
    const onboarding = await journeyOf(6, "ONBOARDING");
    await expect(saveExitSurvey(newcomer, onboarding.id, { reason: "TIME", recommend: 5, comment: "" })).rejects.toThrow(Forbidden);
  });

  it("shows the leaver their checklist on Home", async () => {
    const { own } = await myJourneys(leaver, now);
    expect(own).toEqual([expect.objectContaining({ kind: "OFFBOARDING", surveySent: true })]);
    expect(own[0].next.every((x) => x.forWhom === "MEMBER")).toBe(true);
  });
});

describe("checklist setup", () => {
  it("is for the LCP, LCVP MXP and the MC, and changes only new checklists", async () => {
    await expect(getJourneySetup(lauTl, LAU)).rejects.toThrow(Forbidden);
    await expect(getJourneySetup(aubLcvp, LAU)).rejects.toThrow(Forbidden);
    const before = await journeyOf(6, "ONBOARDING");
    await addSetupTask(lauLcvp, LAU, "ONBOARDING", { title: "Sign the code of conduct", details: "", link: null, forWhom: "MEMBER", dueDays: 2 });
    const setup = await getJourneySetup(mcvp, LAU);
    expect(setup.tasks.ONBOARDING.at(-1)?.title).toBe("Sign the code of conduct");
    expect((await journeyOf(6, "ONBOARDING")).tasks).toHaveLength(before.tasks.length);
  });

  it("moves tasks and keeps at least one", async () => {
    const { tasks } = await getJourneySetup(aubLcvp, AUB);
    const [firstTask, second] = tasks.OFFBOARDING;
    await moveSetupTask(aubLcvp, second.id, "up");
    expect((await getJourneySetup(aubLcvp, AUB)).tasks.OFFBOARDING[0].id).toBe(second.id);
    await expect(moveSetupTask(lauLcvp, firstTask.id, "up")).rejects.toThrow(Forbidden);
    for (const task of tasks.OFFBOARDING.slice(1)) await removeSetupTask(aubLcvp, task.id);
    await expect(removeSetupTask(aubLcvp, firstTask.id)).rejects.toThrow(Forbidden);
    expect((await getJourneySetup(aubLcvp, AUB)).tasks.OFFBOARDING).toHaveLength(1);
  });

  it("records setup changes in the audit log without the task text", async () => {
    const events = await t.prisma.auditEvent.findMany({ where: { action: "onboarding.setup" } });
    expect(events.length).toBeGreaterThan(0);
    expect(JSON.stringify(events)).not.toContain("code of conduct");
  });
});

describe("handovers", () => {
  it("lets people write only for their own roles", async () => {
    await saveHandover(leaver, 70, "Sponsor list is in the drive.");
    await expect(saveHandover(lauLcvp, 70, "Not mine.")).rejects.toThrow(Forbidden);
    await expect(saveHandover(leaver, 20, "Not mine.")).rejects.toThrow(Forbidden);
  });

  it("shows the next holder of the same role what the people before wrote", async () => {
    await person(10, "Yara Khalil", LAU, "Team Leader", "Marketing", "2026-12-05", null);
    const [role] = await getHandovers({ personId: 10, standing: "current", grants: [] }, now);
    expect(role).toMatchObject({ title: "Team Leader", current: true, handover: null });
    expect(role.before).toEqual([expect.objectContaining({ fullName: "Karim Nassar", body: "Sponsor list is in the drive." })]);
    const [tl] = await getHandovers(lauTl, now);
    expect(tl.before).toEqual([]);
  });

  it("removes a handover saved empty", async () => {
    await saveHandover(leaver, 70, "");
    expect(await t.prisma.handover.count()).toBe(0);
    await saveHandover(leaver, 70, "Sponsor list is in the drive.");
  });

  it("shows the leaver's handover to the MXP team on their checklist", async () => {
    const { id } = await journeyOf(7, "OFFBOARDING");
    expect((await getJourney(lauLcvp, id, now))?.handovers).toEqual([expect.objectContaining({ title: "Team Leader" })]);
    expect((await getJourney(leaver, id, now))?.handovers).toEqual([]);
  });
});

describe("your data", () => {
  it("includes checklists, survey answers and handovers in the download", async () => {
    const data = await exportMyData(leaver);
    expect(data.checklists).toEqual([expect.objectContaining({ kind: "OFFBOARDING", survey: expect.objectContaining({ recommend: 9 }) })]);
    expect(data.handovers).toEqual([expect.objectContaining({ body: "Sponsor list is in the drive." })]);
  });

  it("deletes checklists and survey answers on request, and keeps handovers", async () => {
    const { id } = await journeyOf(6, "ONBOARDING");
    await setBuddy(lauLcvp, id, 5, now);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [7, 5], now));
    expect(await t.prisma.journey.count({ where: { personId: 7 } })).toBe(0);
    expect(await t.prisma.exitSurvey.count()).toBe(0);
    expect((await journeyOf(6, "ONBOARDING")).buddyId).toBeNull();
    expect(await t.prisma.handover.count()).toBe(1);
  });
});
