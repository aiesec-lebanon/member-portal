import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { getAccessMatrix, saveAccessMatrix } from "@/lib/data/access";
import { addKept, applicantEmails, decide, getApplicant, interviewerChoices, moveToStep, schedule, transfer } from "@/lib/data/recruitment/applicant";
import { getLcBoard, getNationalBoard, listRounds, pickRound } from "@/lib/data/recruitment/board";
import { receiveApplication } from "@/lib/data/recruitment/intake";
import { getScorecard, myInterviews, saveScorecard, toScoreCount } from "@/lib/data/recruitment/interviews";
import { deleteRound, saveRound } from "@/lib/data/recruitment/rounds";
import { addStep, getSetup, moveStep, removeCriterion, removeStep, saveEmail, saveTask } from "@/lib/data/recruitment/setup";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { purgeApplications } from "@/lib/jobs/retention";
import type { ReceivedApplication } from "@/lib/recruitment/form";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const now = new Date("2026-11-25T10:00:00Z");
let matrix: { role: string; right: string }[];

const actor = (personId: number, ...grants: Grant[]): Actor => ({ personId, standing: "current", grants, rights: resolveRights(grants, matrix) });
const g = (tier: Grant["tier"], officeId: number, fn: string): Grant => ({ tier, officeId, function: fn });
let mcvp: Actor, lauLcvp: Actor, lauTl: Actor, aubLcvp: Actor, lauMarketer: Actor;

const received = (overrides: Partial<ReceivedApplication> = {}): ReceivedApplication => ({
  responseId: crypto.randomUUID(),
  submittedAt: new Date("2026-11-19T20:14:00Z"),
  fullName: "Lea Haddad",
  email: "lea@example.com",
  phone: "+961 3 482 119",
  birthday: null,
  university: "Lebanese American University",
  fieldOfStudy: null,
  area: "Marketing",
  motivation: "To lead.",
  cvUrl: "https://drive.google.com/file/d/lea/view",
  keep: false,
  otherAnswers: [],
  ...overrides,
});

async function store(overrides: Partial<ReceivedApplication> = {}) {
  const input = received(overrides);
  await receiveApplication(input);
  return (await t.prisma.application.findUniqueOrThrow({ where: { responseId: input.responseId } })).id;
}

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  matrix = await t.prisma.accessRight.findMany();
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  await t.prisma.recruitmentRound.create({ data: { name: "Fall 2026", opensOn: new Date("2026-10-20"), closesOn: new Date("2026-11-20") } });
  const people = [
    { id: 1, name: "Hala Itani", office: MC, title: "MCVP Member Experience", role: "MCVP", fn: "Member Experience" },
    { id: 2, name: "Rami Khoury", office: LAU, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 3, name: "Tala Saab", office: LAU, title: "Team Leader MXP", role: "TL", fn: "Member Experience" },
    { id: 4, name: "Rana Saleh", office: AUB, title: "LCVP Member Experience", role: "LCVP", fn: "Member Experience" },
    { id: 5, name: "Mira Aoun", office: LAU, title: "Team Member", role: "TM", fn: "Marketing" },
    { id: 6, name: "Omar Fakhoury", office: LAU, title: "LCVP Marketing", role: "LCVP", fn: "Marketing" },
  ];
  for (const p of people) {
    await t.prisma.person.create({ data: { id: p.id, fullName: p.name } });
    await t.prisma.position.create({
      data: { id: p.id * 10, personId: p.id, officeId: p.office, title: p.title, roleName: p.role, function: p.fn, startsOn: new Date("2026-08-01"), endsOn: new Date("2027-07-31") },
    });
  }
  mcvp = actor(1, g("MEMBER", MC, "Member Experience"), g("MCVP", MC, "Member Experience"));
  lauLcvp = actor(2, g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience"));
  lauTl = actor(3, g("MEMBER", LAU, "Member Experience"), g("TEAM_LEADER", LAU, "Member Experience"));
  aubLcvp = actor(4, g("MEMBER", AUB, "Member Experience"), g("LCVP", AUB, "Member Experience"));
  lauMarketer = actor(5, g("MEMBER", LAU, "Marketing"));
});

afterAll(async () => {
  await t.stop();
});

describe("applicant lists", () => {
  it("shows an LC its own applicants at Applied, with a Twice tag for a repeated email", async () => {
    await store();
    await store({ fullName: "Lea H." });
    await store({ fullName: "Karim Nassar", email: "karim@example.com", cvUrl: null });
    const round = pickRound(await listRounds(), undefined, now);
    const board = await getLcBoard(lauLcvp, LAU, round, null);
    expect(board.steps.map((s) => `${s.name} ${s.count}`)).toEqual(["Applied 3", "Interviewed 0", "Decision 0"]);
    expect(board.applicants.map((a) => [a.fullName, a.twice, a.hasCv])).toEqual(
      expect.arrayContaining([
        ["Lea Haddad", true, true],
        ["Karim Nassar", false, false],
      ]),
    );
    expect(board.canSetup).toBe(true);
  });

  it("keeps other LCs and members without the right out", async () => {
    const round = pickRound(await listRounds(), undefined, now);
    await expect(getLcBoard(aubLcvp, LAU, round, null)).rejects.toThrow(Forbidden);
    await expect(getLcBoard(lauMarketer, LAU, round, null)).rejects.toThrow(Forbidden);
    await expect(getNationalBoard(lauLcvp, round)).rejects.toThrow(Forbidden);
  });

  it("finds applicants by name or email across steps", async () => {
    const round = pickRound(await listRounds(), undefined, now);
    const board = await getLcBoard(lauTl, LAU, round, { search: "KARIM@" });
    expect(board.applicants.map((a) => a.fullName)).toEqual(["Karim Nassar"]);
  });

  it("shows the MC every LC side by side, and applications no LC matched", async () => {
    await store({ university: "Unknown University", email: "x@example.com" });
    const round = pickRound(await listRounds(), undefined, now);
    const board = await getNationalBoard(mcvp, round);
    expect(board.columns.map((c) => c.label)).toEqual(["Applied", "Interviewed", "Decision"]);
    expect(board.rows.find((r) => r.id === LAU)?.cells).toEqual([3, 0, 0]);
    expect(board.rows.find((r) => r.id === AUB)?.cells).toEqual([0, 0, 0]);
    expect(board.unassigned).toBe(1);
  });
});

describe("moving and deciding", () => {
  it("moves through the LC's steps and records a decision", async () => {
    const id = await store({ email: "maya@example.com", fullName: "Maya Saab" });
    const setup = await getSetup(lauLcvp, LAU);
    const interviewed = setup.steps.find((s) => s.name === "Interviewed")!;
    await moveToStep(lauTl, id, interviewed.id);
    await decide(lauLcvp, id, "JOINED");
    const a = await getApplicant(lauLcvp, id);
    expect(a.outcome).toBe("JOINED");
    expect(a.track.map((s) => [s.name, s.done])).toEqual([
      ["Applied", true],
      ["Interviewed", true],
      ["Decision", false],
    ]);
    await decide(lauLcvp, id, null);
    expect((await getApplicant(lauLcvp, id)).outcome).toBeNull();
  });

  it("refuses moves from people without the right, and steps of another LC", async () => {
    const id = await store({ email: "no@example.com" });
    const aubSteps = await getSetup(aubLcvp, AUB);
    await expect(moveToStep(lauLcvp, id, aubSteps.steps[1].id)).rejects.toThrow(Forbidden);
    await expect(decide(lauMarketer, id, "JOINED")).rejects.toThrow(Forbidden);
    await expect(decide(aubLcvp, id, "JOINED")).rejects.toThrow(Forbidden);
  });

  it("lets only the MC move an applicant to another LC, starting again at Applied", async () => {
    const id = await store({ email: "move@example.com" });
    await expect(transfer(lauLcvp, id, AUB)).rejects.toThrow(Forbidden);
    await transfer(mcvp, id, AUB);
    const a = await getApplicant(aubLcvp, id);
    expect(a.office?.label).toBe("AIESEC in AUB");
    expect(a.track[0]).toMatchObject({ name: "Applied", current: true });
  });
});

describe("interviews", () => {
  it("offers interviewers whose role may interview for the LC", async () => {
    const names = (await interviewerChoices(LAU, now)).map((c) => c.name);
    expect(names).toEqual(["Hala Itani", "Omar Fakhoury", "Rami Khoury", "Tala Saab"]);
  });

  it("hides others' scores from an interviewer until they save their own", async () => {
    const id = await store({ email: "jad@example.com", fullName: "Jad Azar" });
    await schedule(lauLcvp, id, { interviewAt: new Date("2026-11-26T15:00:00Z"), interviewerIds: [2, 3, 5] }, now);
    const a = await getApplicant(lauLcvp, id);
    expect(a.interviewers.map((i) => i.name)).toEqual(["Rami Khoury", "Tala Saab"]);

    const [mine] = await myInterviews(lauTl);
    expect(await toScoreCount(lauTl)).toBe(1);
    const card = await getScorecard(lauTl, mine.id);
    expect(card.criteria).toHaveLength(8);
    await saveScorecard(lauTl, mine.id, { scores: { [card.criteria[0].id]: 4, [card.criteria[1].id]: 9 }, note: "Clear examples." });
    expect(await toScoreCount(lauTl)).toBe(0);

    const blind = await getApplicant(lauLcvp, id);
    expect(blind.scores).toBeNull();
    expect(blind.notes).toEqual([]);
    const rami = (await myInterviews(lauLcvp)).find((i) => i.name === "Jad Azar")!;
    await saveScorecard(lauLcvp, rami.id, { scores: { [card.criteria[0].id]: 3 }, note: null });
    const seen = await getApplicant(lauLcvp, id);
    expect(seen.scores?.criteria[0].average).toBe(3.5);
    expect(seen.scores?.criteria[1].average).toBeNull();
    expect(seen.notes).toEqual([{ name: "Tala", note: "Clear examples." }]);
  });

  it("lets nobody open or save someone else's scorecard", async () => {
    const [mine] = await myInterviews(lauTl);
    await expect(getScorecard(lauLcvp, mine.id)).rejects.toThrow(Forbidden);
    await expect(saveScorecard(mcvp, mine.id, { scores: {}, note: null })).rejects.toThrow(Forbidden);
  });

  it("fills the LC's emails for the applicant", async () => {
    const [mine] = await myInterviews(lauTl);
    const card = await getScorecard(lauTl, mine.id);
    const a = await getApplicant(lauLcvp, card.applicationId);
    const emails = await applicantEmails(lauLcvp, a, now);
    expect(emails.map((e) => e.label)).toEqual(["Interview invite", "Joined", "Not selected"]);
    const invite = decodeURIComponent(emails[0].href);
    expect(invite).toContain("mailto:jad@example.com?subject=Your interview with AIESEC in LAU");
    expect(invite).toContain("Hi Jad,");
    expect(invite).toContain("with Rami Khoury and Tala Saab");
    expect(invite).toContain("Rami Khoury\nLCVP Member Experience, AIESEC in LAU");
  });
});

describe("setup", () => {
  it("adds steps before Decision, reorders them and removes only empty ones", async () => {
    await addStep(lauLcvp, LAU, "Group call");
    let steps = (await getSetup(lauLcvp, LAU)).steps;
    expect(steps.map((s) => s.name)).toEqual(["Applied", "Task", "Interviewed", "Group call", "Decision"]);
    await moveStep(lauLcvp, steps[3].id, "up");
    steps = (await getSetup(lauLcvp, LAU)).steps;
    expect(steps.map((s) => s.name)).toEqual(["Applied", "Task", "Group call", "Interviewed", "Decision"]);
    expect(await removeStep(lauLcvp, steps[2].id)).toBe(true);
    const interviewed = steps.find((s) => s.name === "Interviewed")!;
    const id = await store({ email: "busy@example.com" });
    await moveToStep(lauLcvp, id, interviewed.id);
    expect(await removeStep(lauLcvp, interviewed.id)).toBe(false);
    await expect(removeStep(lauLcvp, steps[0].id)).rejects.toThrow(Forbidden);
  });

  it("switches the task on with its text, and refuses to switch it off with applicants in it", async () => {
    expect(await saveTask(lauLcvp, LAU, { enabled: true, task: "Design a post.", dueDays: 3 })).toBe(true);
    const task = (await getSetup(lauLcvp, LAU)).steps.find((s) => s.kind === "TASK")!;
    const id = await store({ email: "task@example.com" });
    await moveToStep(lauLcvp, id, task.id);
    expect(await saveTask(lauLcvp, LAU, { enabled: false, task: null, dueDays: null })).toBe(false);
    await expect(saveTask(lauTl, LAU, { enabled: false, task: null, dueDays: null })).rejects.toThrow(Forbidden);
  });

  it("keeps a removed criterion's scores, and saves an LC's own email text", async () => {
    const setup = await getSetup(lauLcvp, LAU);
    await removeCriterion(lauLcvp, setup.criteria[0].id);
    expect((await getSetup(lauLcvp, LAU)).criteria).toHaveLength(7);
    expect(await t.prisma.recruitmentCriterion.count({ where: { id: setup.criteria[0].id } })).toBe(1);
    await saveEmail(lauLcvp, LAU, "JOINED", { subject: "Welcome!", body: "Hi {first name}" });
    expect((await getSetup(lauLcvp, LAU)).emails.find((e) => e.kind === "JOINED")).toMatchObject({ subject: "Welcome!", edited: true });
  });
});

describe("rounds and kept applicants", () => {
  it("lets only national roles change rounds, and keeps a round that has applications", async () => {
    await expect(saveRound(lauLcvp, null, { name: "Spring 2027", opensOn: new Date("2027-02-01"), closesOn: new Date("2027-03-01") })).rejects.toThrow(Forbidden);
    await saveRound(mcvp, null, { name: "Spring 2027", opensOn: new Date("2027-02-01"), closesOn: new Date("2027-03-01") });
    const fall = (await listRounds()).find((r) => r.name === "Fall 2026")!;
    expect(await deleteRound(mcvp, fall.id)).toBe(false);
  });

  it("adds someone kept from an earlier round to the new one at Applied", async () => {
    const id = await store({ email: "kept@example.com", fullName: "Yara Mansour", keep: true });
    await decide(lauLcvp, id, "NOT_SELECTED");
    const spring = (await listRounds()).find((r) => r.name === "Spring 2027")!;
    const board = await getLcBoard(lauLcvp, LAU, spring, { kept: true });
    expect(board.kept).toEqual({ count: 1, from: "Fall 2026" });
    expect(board.applicants.map((a) => a.fullName)).toEqual(["Yara Mansour"]);
    await addKept(lauLcvp, id, spring.id);
    const after = await getLcBoard(lauLcvp, LAU, spring, null);
    expect(after.applicants).toEqual([expect.objectContaining({ fullName: "Yara Mansour", keptFrom: "Fall 2026" })]);
  });
});

describe("access matrix", () => {
  it("lets admins change rights, drops national rights for LC roles and keeps the MCM IM an admin", async () => {
    await expect(getAccessMatrix(lauLcvp)).rejects.toThrow(Forbidden);
    const saved = await saveAccessMatrix(mcvp, [
      { role: "mcvp_mxp", right: "admin" },
      { role: "lcp", right: "rounds" },
      { role: "lcvp_mxp", right: "see" },
      { role: "nobody", right: "see" },
    ]);
    expect(saved).toBe(3);
    expect((await getAccessMatrix(mcvp)).map((r) => `${r.role}:${r.right}`).sort()).toEqual(["lcvp_mxp:see", "mcm_im:admin", "mcvp_mxp:admin"]);
    expect(await t.prisma.auditEvent.count({ where: { action: "access.update", actorPersonId: 1 } })).toBe(1);
  });
});

describe("deleting applications", () => {
  it("deletes 3 months after the round closes, or 12 for someone kept, and lists their CVs", async () => {
    await t.prisma.application.updateMany({ data: { outcome: "JOINED", keep: false } });
    const kept = await store({ email: "later@example.com", keep: true, cvUrl: "https://drive.google.com/file/d/kept/view" });
    await t.prisma.application.update({ where: { id: kept }, data: { outcome: "NOT_SELECTED" } });
    const before = await t.prisma.application.count({ where: { round: { name: "Fall 2026" } } });

    expect(await purgeApplications(t.prisma, new Date("2027-02-19T12:00:00Z"))).toBe(0);
    const purged = await purgeApplications(t.prisma, new Date("2027-02-21T12:00:00Z"));
    expect(purged).toBe(before - 1);
    expect(await t.prisma.application.findUnique({ where: { id: kept } })).not.toBeNull();
    const cvs = await t.prisma.cvDeletion.findMany();
    expect(cvs.length).toBeGreaterThan(0);
    expect(cvs.every((c) => c.roundName === "Fall 2026")).toBe(true);

    await purgeApplications(t.prisma, new Date("2027-11-21T12:00:00Z"));
    expect(await t.prisma.application.count()).toBe(0);
  });
});
