import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import type { Grant } from "@/lib/access/roles";
import { addAccount, clickupSetup, connectList, deliveredWithoutHours, linkUser, myClickUp, resetUser, setTaskHours, syncClickUpNow, tasksForHours, updateList } from "@/lib/data/clickup";
import { hoursSummary } from "@/lib/data/hours";
import { exportMyData } from "@/lib/data/privacy";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { tokenContext } from "@/lib/jobs/clickup";
import { erasePersonalData } from "@/lib/jobs/retention";
import { unseal } from "@/lib/security/seal";

import { testDatabase } from "../db";

const KEY = randomBytes(32).toString("base64");
const BASE = "https://clickup.test/api/v2";
const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));
vi.mock("@/lib/env", () => ({ env: () => ({ SECRETS_KEY: KEY, CLICKUP_API_URL: BASE }) }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU] = [182, 1001];
const TOKEN = "pk_900_GOODTOKEN";
const now = new Date("2026-12-12T09:00:00Z");
const ms = (iso: string) => String(new Date(iso).getTime());
const g = (tier: Grant["tier"], officeId: number, fn: string | null = null): Grant => ({ tier, officeId, function: fn });
const admin: Actor = { personId: 1, standing: "current", grants: [g("MEMBER", MC, "Information Management"), g("PLATFORM_ADMIN", MC)] };
const marketer: Actor = { personId: 2, standing: "current", grants: [g("MEMBER", LAU, "Marketing")] };
const leader: Actor = { personId: 3, standing: "current", grants: [g("MEMBER", LAU, "Marketing"), g("TEAM_LEADER", LAU, "Marketing")] };
const lcp: Actor = { personId: 7, standing: "current", grants: [g("LCP", LAU)] };

const person = (id: number, username: string, email: string) => ({ id, username, email });
const [tala, rami, omar, shared] = [person(101, "Tala", "Tala@Example.org"), person(103, "Rami", "rami@example.org"), person(104, "Omar", "omar@example.org"), person(105, "Shared", "shared@example.org")];
const task = (id: string, name: string, status: string, assignees: object[], extra: Record<string, unknown> = {}) => ({
  id,
  name,
  status: { status, type: "custom" },
  assignees,
  date_done: null,
  date_closed: null,
  date_updated: ms("2026-12-10T10:00:00Z"),
  due_date: ms("2026-12-20T10:00:00Z"),
  time_estimate: null,
  ...extra,
});
const STATUSES = [
  { status: "to do", type: "open" },
  { status: "in progress", type: "custom" },
  { status: "in review", type: "custom" },
  { status: "accepted", type: "done" },
  { status: "rejected", type: "done" },
  { status: "closed", type: "closed" },
];
let tasks: object[] = [];
let taskStatus = 200;

const clickup = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input).replace(BASE, "");
  if ((init?.headers as Record<string, string>).Authorization !== TOKEN) return new Response("{}", { status: 401 });
  if (path === "/user") return Response.json({ user: { id: 900, username: "platforms", email: "platforms@example.org" } });
  if (path === "/list/555") return Response.json({ id: "555", name: "Marketing sprint", space: { name: "LAU" }, folder: { name: "hidden", hidden: true }, statuses: STATUSES });
  if (path.startsWith("/list/555/task?")) return taskStatus === 200 ? Response.json({ tasks, last_page: true }) : new Response("{}", { status: taskStatus });
  return new Response("{}", { status: 401 });
}) as typeof fetch;

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'LAU', 'LC', 182, now())`);
  const people: [number, string, string | null, string | null][] = [
    [1, "Dana Mansour", "dana@example.org", null],
    [2, "Tala Saab", "tala@example.org", "Marketing"],
    [3, "Rami Haddad", "rami@example.org", "Marketing"],
    [4, "Omar Saleh", "omar@example.org", "Finance"],
    [5, "Lea Khoury", "shared@example.org", "Marketing"],
    [6, "Karim Aoun", "Shared@example.org", "Marketing"],
    [7, "Nour Khalil", null, null],
  ];
  for (const [id, fullName, email, fn] of people) {
    await t.prisma.person.create({ data: { id, fullName, details: email ? { create: { email } } : undefined } });
    await t.prisma.position.create({ data: { id: id * 10, personId: id, officeId: id === 1 ? MC : LAU, title: "Member", function: fn, startsOn: new Date("2026-07-01"), endsOn: new Date("2027-06-30") } });
  }
  tasks = [
    task("t1", "Flyers", "accepted", [tala, rami], { date_done: ms("2026-12-03T22:30:00Z") }),
    task("t2", "Budget", "in progress", [omar], { time_estimate: 7_200_000 }),
    task("t3", "Stand", "closed", [shared], { time_estimate: 3_600_000, date_closed: ms("2026-12-08T10:00:00Z") }),
    task("t4", "Report", "Accepted", [omar], { time_estimate: 10_800_000, date_done: ms("2026-12-05T10:00:00Z") }),
  ];
});

afterAll(async () => {
  await t.stop();
});

describe("connecting ClickUp", () => {
  it("is for admins only", async () => {
    await expect(clickupSetup(marketer)).rejects.toThrow(Forbidden);
    await expect(addAccount(marketer, TOKEN, clickup)).rejects.toThrow(Forbidden);
  });

  it("checks a token with ClickUp, then keeps it sealed and out of sight", async () => {
    expect(await addAccount(admin, "Bearer x", clickup)).toBe("shape");
    expect(await addAccount(admin, "pk_900_WRONGTOKEN", clickup)).toBe("token");
    expect(await addAccount(admin, TOKEN, clickup)).toBeNull();
    const saved = await t.prisma.clickUpToken.findFirstOrThrow();
    expect(Buffer.from(saved.sealed).toString("latin1")).not.toContain(TOKEN);
    expect(unseal(saved.sealed, tokenContext(900), KEY)).toBe(TOKEN);
    const setup = await clickupSetup(admin, now);
    expect(setup.accounts).toMatchObject([{ username: "platforms", lists: 0 }]);
    expect(JSON.stringify(setup)).not.toContain("pk_");
    expect(await t.prisma.auditEvent.count({ where: { action: "clickup.account" } })).toBe(1);
  });

  it("connects lists the account can open, and syncs them", async () => {
    const accountId = (await t.prisma.clickUpAccount.findFirstOrThrow()).id;
    expect(await connectList(admin, { link: "not a list", accountId, officeId: LAU }, clickup, now)).toBe("link");
    expect(await connectList(admin, { link: "https://app.clickup.com/1/v/li/666", accountId, officeId: LAU }, clickup, now)).toBe("access");
    expect(await connectList(admin, { link: "https://app.clickup.com/1/v/b/6-555-2", accountId, officeId: LAU }, clickup, now)).toBeNull();
    expect(await connectList(admin, { link: "555", accountId, officeId: LAU }, clickup, now)).toBe("taken");
    const list = await t.prisma.clickUpList.findUniqueOrThrow({ where: { id: "555" } });
    expect(list).toMatchObject({ name: "Marketing sprint", path: "LAU", doneStatuses: ["accepted", "rejected", "closed"], syncError: null });
    expect(await t.prisma.clickUpTask.count()).toBe(4);
  });

  it("matches people by an email only one member has", async () => {
    const users = await t.prisma.clickUpUser.findMany({ orderBy: { id: "asc" }, select: { id: true, personId: true } });
    expect(users).toEqual([
      { id: 101, personId: 2 },
      { id: 103, personId: 3 },
      { id: 104, personId: 4 },
      { id: 105, personId: null },
    ]);
  });
});

describe("hours from tasks", () => {
  it("counts a delivered task's ClickUp estimate on the day it was delivered", async () => {
    const logs = await t.prisma.hourLog.findMany({ select: { personId: true, taskId: true, minutes: true, workedOn: true, officeId: true, function: true, status: true } });
    expect(logs).toEqual([{ personId: 4, taskId: "t4", minutes: 180, workedOn: new Date("2026-12-05"), officeId: LAU, function: "Finance", status: "CONFIRMED" }]);
    expect(await hoursSummary(4, "26.27", now)).toMatchObject({ total: 3, fromTasks: 3, logged: 0 });
  });

  it("shows leaders their team's tasks, never their own", async () => {
    const mine = await tasksForHours(leader, now);
    expect(mine.missing.map((r) => [r.taskId, r.person.fullName])).toEqual([["t1", "Tala Saab"]]);
    expect(mine.set).toEqual([]);
    expect(await deliveredWithoutHours(leader, now)).toBe(1);
    const president = await tasksForHours(lcp, now);
    expect(president.missing.map((r) => `${r.taskId}:${r.person.fullName}`).sort()).toEqual(["t1:Rami Haddad", "t1:Tala Saab"]);
    expect(president.set.map((r) => [r.taskId, r.minutes, r.fromClickUp])).toEqual([
      ["t4", 180, true],
      ["t2", 120, true],
    ]);
    expect(await tasksForHours(marketer, now)).toEqual({ missing: [], set: [] });
  });

  it("lets leaders set hours, which count once delivered", async () => {
    await expect(setTaskHours(leader, [{ taskId: "t1", userId: 103, minutes: 60 }], now)).rejects.toThrow(Forbidden);
    await expect(setTaskHours(leader, [{ taskId: "t2", userId: 104, minutes: 60 }], now)).rejects.toThrow(Forbidden);
    expect(await setTaskHours(leader, [{ taskId: "t1", userId: 101, minutes: 90 }], now)).toBe(1);
    expect(await setTaskHours(leader, [{ taskId: "t1", userId: 101, minutes: 90 }], now)).toBe(0);
    expect(await t.prisma.hourLog.findFirst({ where: { taskId: "t1", personId: 2 } })).toMatchObject({ minutes: 90, decidedById: 3, workedOn: new Date("2026-12-04") });
    expect((await myClickUp(marketer, now)).waiting).toEqual([]);
    expect(await setTaskHours(lcp, [{ taskId: "t2", userId: 104, minutes: 30 }], now)).toBe(1);
    expect(await t.prisma.hourLog.count({ where: { taskId: "t2" } })).toBe(0);
  });

  it("clears a leader's hours back to ClickUp's estimate, or nothing", async () => {
    await setTaskHours(lcp, [{ taskId: "t1", userId: 103, minutes: 45 }], now);
    expect(await t.prisma.hourLog.count({ where: { taskId: "t1", personId: 3 } })).toBe(1);
    await setTaskHours(lcp, [{ taskId: "t1", userId: 103, minutes: null }], now);
    expect(await t.prisma.hourLog.count({ where: { taskId: "t1", personId: 3 } })).toBe(0);
    expect((await myClickUp({ ...marketer, personId: 3 }, now)).waiting).toEqual([{ id: "t1", name: "Flyers", doneOn: new Date("2026-12-04") }]);
  });

  it("stops counting reopened tasks and keeps delivered ones that leave the list", async () => {
    tasks = [task("t4", "Report", "in progress", [omar], { time_estimate: 10_800_000 }), task("t3", "Stand", "closed", [shared], { time_estimate: 3_600_000 })];
    expect(await syncClickUpNow(admin, clickup, now)).toEqual({ lists: 1, tasks: 2, failed: 0, busy: 0 });
    expect(await t.prisma.hourLog.count({ where: { taskId: "t4" } })).toBe(0);
    expect(await t.prisma.clickUpTask.findUnique({ where: { id: "t2" } })).toBeNull();
    expect(await t.prisma.hourLog.findFirst({ where: { taskId: "t1", personId: 2 } })).toMatchObject({ minutes: 90 });
  });

  it("follows the list's committee and delivered statuses", async () => {
    await updateList(admin, "555", { officeId: MC, accountId: null, doneStatuses: ["accepted", "in progress", "not a status"] }, clickup, now);
    expect((await t.prisma.clickUpList.findUniqueOrThrow({ where: { id: "555" } })).doneStatuses).toEqual(["in progress", "accepted"]);
    expect(await t.prisma.hourLog.findFirst({ where: { taskId: "t4" } })).toMatchObject({ officeId: MC, function: null, minutes: 180, workedOn: new Date("2026-12-10") });
    expect(await t.prisma.hourLog.findFirst({ where: { taskId: "t1" } })).toMatchObject({ officeId: MC });
  });
});

describe("people and problems", () => {
  it("lets admins link and unlink people the email didn't match", async () => {
    await expect(linkUser(marketer, 105, 5)).rejects.toThrow(Forbidden);
    await updateList(admin, "555", { officeId: LAU, accountId: null, doneStatuses: ["closed"] }, clickup, now);
    await linkUser(admin, 105, 5, now);
    expect(await t.prisma.hourLog.findFirst({ where: { taskId: "t3" } })).toMatchObject({ personId: 5, minutes: 60 });
    await linkUser(admin, 105, null, now);
    expect(await t.prisma.hourLog.count({ where: { taskId: "t3" } })).toBe(0);
    await syncClickUpNow(admin, clickup, now);
    expect(await t.prisma.clickUpUser.findUnique({ where: { id: 105 } })).toMatchObject({ personId: null, linked: true });
    await resetUser(admin, 105, now);
    expect(await t.prisma.clickUpUser.findUnique({ where: { id: 105 } })).toMatchObject({ personId: null, linked: false });
  });

  it("records why a list failed and keeps what it had", async () => {
    taskStatus = 429;
    expect(await syncClickUpNow(admin, clickup, now)).toMatchObject({ failed: 1 });
    expect((await clickupSetup(admin, now)).lists[0]).toMatchObject({ syncError: "rate_limit", tasks: 3 });
    taskStatus = 200;
    await syncClickUpNow(admin, clickup, now);
    expect((await clickupSetup(admin, now)).lists[0].syncError).toBeNull();
  });

  it("is in the person's download and goes when their data is deleted", async () => {
    const data = await exportMyData({ personId: 2, standing: "current", grants: [] });
    expect(data.clickUp).toEqual([
      { email: "tala@example.org", username: "Tala", linkedBy: "your profile email", tasks: [expect.objectContaining({ id: "t1", name: "Flyers", hoursSetByLeader: 1.5 })] },
    ]);
    await t.prisma.$transaction((tx) => erasePersonalData(tx as never, [2, 3], new Date()));
    expect(await t.prisma.clickUpUser.count({ where: { id: { in: [101, 103] } } })).toBe(0);
    expect(await t.prisma.hourLog.count({ where: { personId: 2 } })).toBe(0);
    expect(await t.prisma.clickUpTask.count({ where: { id: "t1" } })).toBe(1);
  });
});
