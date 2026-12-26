import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { resolveRights } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { addGoal, deleteGoal, goalsFor, growthAccess, updateGoal } from "@/lib/data/growth";
import { addLearning, deleteLearning, learningRecord } from "@/lib/data/learning";
import { exportMyData } from "@/lib/data/privacy";
import { deleteReview, getReview, markDiscussed, personReviews, reviewCards, reviewList, reviewOffices, saveReviewPart, startReview } from "@/lib/data/reviews";
import { myPlan, personPlan, savePlan, talentBoard, talentOffices } from "@/lib/data/talent";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { GoalInput, ReviewPartInput } from "@/lib/growth/inputs";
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

const goal = (title: string, overrides: Partial<GoalInput> = {}): GoalInput => ({ title, measure: null, dueOn: null, status: "NOT_STARTED", note: null, ...overrides });
const part: ReviewPartInput = {
  wentWell: "Ran two info sessions.",
  workOn: "Asking for help sooner.",
  nextSteps: "Lead a recruitment drive.",
  activatingLeadership: "GROWING",
  demonstratingIntegrity: "STRENGTH",
  enjoyingParticipation: "FOCUS",
  livingDiversity: "GROWING",
  strivingForExcellence: "STRENGTH",
  actingSustainably: "GROWING",
};

describe("who reviews whom", () => {
  it("lists the committees and people each leader reviews, by name", async () => {
    expect((await reviewOffices(marketingTl)).map((o) => o.id)).toEqual([LAU]);
    expect((await reviewOffices(mcvp)).map((o) => o.id)).toEqual([AUB, LAU, MC]);
    expect(await reviewOffices(marketer)).toEqual([]);
    const ids = async (a: Actor) => (await reviewList(a, LAU, now)).people.map((p) => p.id);
    expect(await ids(marketingTl)).toEqual([5]);
    expect(await ids(lauMxp)).toEqual([5, 6, 4]);
    expect(await ids(lcp)).toEqual([5, 6, 3, 4]);
    expect(await ids(mcvp)).toEqual([5, 2, 6, 3, 4]);
    await expect(reviewList(marketer, LAU, now)).rejects.toThrow(Forbidden);
  });

  it("opens someone's growth to them, their reviewers and the committee's leads", async () => {
    expect(await growthAccess(marketer, 5, now)).toMatchObject({ self: true, read: true, write: true, talent: true });
    expect(await growthAccess(marketingTl, 5, now)).toMatchObject({ read: true, write: true, talent: false });
    expect(await growthAccess(lcp, 5, now)).toMatchObject({ read: true, write: true, talent: true });
    expect(await growthAccess(financer, 5, now)).toMatchObject({ read: false, write: false });
    expect(await growthAccess(aubMxp, 5, now)).toMatchObject({ read: false, write: false, talent: false });
    expect(await growthAccess(lcp, 8, now)).toMatchObject({ read: true, write: false });
  });

  it("keeps a current leader's growth from those who rank below them", async () => {
    expect(await growthAccess(lauMxp, 2, now)).toMatchObject({ read: false, write: false });
    const review = await t.prisma.review.create({ data: { personId: 2, officeId: LAU, term: "26.27", kind: "MID" } });
    await expect(getReview(lauMxp, review.id, now)).rejects.toThrow(Forbidden);
    expect(await getReview(lcp, review.id, now)).toMatchObject({ self: true });
    await t.prisma.review.delete({ where: { id: review.id } });
  });
});

describe("goals", () => {
  it("are set by the member or their reviewers, up to five a term", async () => {
    expect(await addGoal(marketer, 5, goal("Run 2 info sessions"), now)).toEqual({});
    expect(await addGoal(marketingTl, 5, goal("Bring 10 sign-ups", { measure: "Sign-up sheet" }), now)).toEqual({});
    await expect(addGoal(financer, 5, goal("Not mine"), now)).rejects.toThrow(Forbidden);
    for (const title of ["Three", "Four", "Five"]) await addGoal(marketer, 5, goal(title), now);
    expect((await addGoal(marketer, 5, goal("Six"), now)).error).toMatch(/5 goals/);
    const { goals, canEdit, full } = await goalsFor(marketingTl, 5, "26.27", now);
    expect([goals.length, canEdit, full]).toEqual([5, true, true]);
    expect(goals[1].by?.fullName).toBe("Tala Saab");
    await expect(goalsFor(financer, 5, "26.27", now)).rejects.toThrow(Forbidden);
  });

  it("change and go only in their own term", async () => {
    const { goals } = await goalsFor(marketer, 5, "26.27", now);
    await updateGoal(marketer, goals[0].id, goal("Run 2 info sessions", { status: "DONE" }), now);
    for (const g of goals.slice(2)) await deleteGoal(marketingTl, g.id, now);
    expect((await goalsFor(marketer, 5, "26.27", now)).goals.map((g) => g.status)).toEqual(["DONE", "NOT_STARTED"]);
    await expect(updateGoal(marketer, goals[0].id, goal("Later"), new Date("2027-08-01"))).rejects.toThrow(Forbidden);
    expect((await goalsFor(marketer, 5, "26.27", new Date("2027-08-01"))).canEdit).toBe(false);
  });
});

describe("reviews", () => {
  let id: string;

  it("are started by a reviewer, once per kind and term", async () => {
    await expect(startReview(marketer, 5, LAU, "MID", now)).rejects.toThrow(Forbidden);
    await expect(startReview(marketingTl, 5, LAU, "MID", now)).resolves.toHaveProperty("id");
    expect(await startReview(lcp, 5, LAU, "MID", now)).toEqual({ error: "This review has already started." });
    id = (await reviewList(marketingTl, LAU, now)).people[0].mid!.id;
    expect((await reviewCards(marketer)).mine).toEqual([{ id, kind: "MID", by: "Tala Saab", stage: "none" }]);
    expect((await reviewCards(marketingTl)).toFinish).toEqual([{ id, kind: "MID", fullName: "Mira Aoun" }]);
  });

  it("share each side as soon as it's saved", async () => {
    await expect(saveReviewPart(marketer, id, "LEADER", part, now)).rejects.toThrow(Forbidden);
    await expect(saveReviewPart(marketingTl, id, "SELF", part, now)).rejects.toThrow(Forbidden);
    await saveReviewPart(marketer, id, "SELF", part, now);
    const seen = await getReview(marketingTl, id, now);
    expect([seen!.stage, seen!.selfPart?.wentWell, seen!.selfPart?.nextSteps, seen!.canWriteLeader, seen!.canDiscuss]).toEqual(["self", "Ran two info sessions.", null, true, false]);
    await saveReviewPart(lauMxp, id, "LEADER", part, now);
    const mine = await getReview(marketer, id, now);
    expect([mine!.leaderPart?.author?.fullName, mine!.leaderPart?.nextSteps, mine!.canDiscuss, mine!.canWriteLeader]).toEqual(["Rami Khoury", "Lead a recruitment drive.", true, false]);
    await expect(getReview(financer, id, now)).rejects.toThrow(Forbidden);
    await expect(deleteReview(marketingTl, id, now)).rejects.toThrow(Forbidden);
  });

  it("freeze once discussed", async () => {
    await markDiscussed(marketer, id, now);
    const done = await getReview(marketingTl, id, now);
    expect([done!.stage, done!.canWriteLeader, done!.canDiscuss]).toEqual(["discussed", false, false]);
    await expect(saveReviewPart(marketer, id, "SELF", part, now)).rejects.toThrow(Forbidden);
    expect((await reviewCards(marketer)).mine).toEqual([]);
    expect(await personReviews(await growthAccess(lcp, 5, now), 5)).toEqual([expect.objectContaining({ id, kind: "MID", stage: "discussed" })]);
  });

  it("can be deleted while nobody has written", async () => {
    const { id: end } = await startReview(lcp, 6, LAU, "END", now);
    await deleteReview(lcp, end!, now);
    expect(await t.prisma.review.count({ where: { personId: 6 } })).toBe(0);
  });
});

describe("learning", () => {
  it("is added by the member and seen by anyone who can open their page", async () => {
    await addLearning(marketer, { kind: "CONFERENCE", title: "LCC Winter", organiser: "AIESEC in LAU", on: new Date("2026-11-20"), link: null, takeaway: "How to run a session." });
    await addLearning(financer, { kind: "COURSE", title: "Excel basics", organiser: null, on: new Date("2026-10-01"), link: null, takeaway: null });
    const record = await learningRecord(lcp, 5);
    expect([record.added.map((l) => l.title), record.canAdd]).toEqual([["LCC Winter"], false]);
    expect((await learningRecord(marketer, 5)).canAdd).toBe(true);
    await expect(learningRecord(financer, 5)).rejects.toThrow(Forbidden);
    const theirs = await t.prisma.learning.findFirstOrThrow({ where: { personId: financer.personId } });
    await expect(deleteLearning(marketer, theirs.id)).rejects.toThrow(Forbidden);
    expect(await t.prisma.learning.count()).toBe(2);
  });
});

describe("next term", () => {
  it("is each member's own plan, changed until the term starts", async () => {
    await savePlan(marketer, { aim: "LCVP", function: "Marketing", why: "I want to grow the team." }, now);
    await savePlan(marketer, { aim: "LEAD_TEAM", function: "Marketing", why: "I want to grow the team." }, now);
    await savePlan(financer, { aim: "STEP_BACK", function: null, why: "Final year." }, now);
    await savePlan(marketingTl, { aim: "NOT_SURE", function: null, why: null }, now);
    expect((await myPlan(marketer, now)).plan).toMatchObject({ term: "27.28", aim: "LEAD_TEAM" });
    expect(await personPlan(marketingTl, 5, false, now)).toBeNull();
  });

  it("shows who wants each seat to the talent right only", async () => {
    expect((await talentOffices(lcp)).map((o) => o.id)).toEqual([LAU]);
    expect(await talentOffices(marketingTl)).toEqual([]);
    await expect(talentBoard(marketingTl, LAU, now)).rejects.toThrow(Forbidden);
    const board = await talentBoard(lcp, LAU, now);
    expect([board.term, board.total, board.answered]).toEqual(["27.28", 5, 3]);
    expect(board.candidates).toEqual([expect.objectContaining({ id: 5, aim: "LEAD_TEAM", terms: 2 })]);
    expect(board.seats.map((s) => [s.id, s.wanted.map((w) => w.id)])).toEqual([
      [2, []],
      [3, []],
      [4, [5]],
    ]);
    expect(board.steppingBack).toEqual([{ id: 6, fullName: "Omar Fakhoury", why: "Final year." }]);
    expect(board.unsure.map((u) => u.id)).toEqual([4]);
  });
});

describe("your data", () => {
  it("exports a member's goals, reviews, learning and plans, and erases them on request", async () => {
    const data = await exportMyData(marketer);
    expect([data.goals.length, data.reviews.length, data.reviews[0].parts.length, data.learning.length, data.nextTermPlans.length]).toEqual([2, 1, 2, 1, 1]);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [5, 3], now));
    for (const count of [
      t.prisma.goal.count({ where: { personId: 5 } }),
      t.prisma.review.count({ where: { personId: 5 } }),
      t.prisma.learning.count({ where: { personId: 5 } }),
      t.prisma.nextTermPlan.count({ where: { personId: 5 } }),
      t.prisma.reviewPart.count({ where: { authorId: 3 } }),
    ])
      expect(await count).toBe(0);
  });
});
