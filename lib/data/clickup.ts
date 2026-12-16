import "server-only";

import { cache } from "react";

import { type Actor, authorize, can, Forbidden } from "@/lib/access/policy";
import { isActive } from "@/lib/access/roles";
import { ClickUpError, clickupClient } from "@/lib/clickup/client";
import { defaultDelivered, hoursFor, type ListStatus, listIdFrom, TOKEN_SHAPE } from "@/lib/clickup/rules";
import { recordAudit } from "@/lib/data/audit";
import { currentMembers } from "@/lib/data/members";
import { db } from "@/lib/db";
import { officeLabel, termOf } from "@/lib/format";
import { matchByEmail, settleTaskHours, syncClickUp, tokenContext } from "@/lib/jobs/clickup";
import { canSeal, SealError, seal, unseal } from "@/lib/security/seal";

type Fetcher = typeof fetch;
export type ConnectProblem = "no_key" | "shape" | "link" | "taken" | "account" | "token" | "access" | "rate_limit" | "unreachable" | "unexpected";

const problemOf = (error: unknown): ConnectProblem => {
  if (error instanceof ClickUpError) return error.code;
  if (error instanceof SealError) return error.code === "no_key" ? "no_key" : "account";
  throw error;
};

const termDays = (term: string) => ({ gte: new Date(`20${term.slice(0, 2)}-07-01`), lt: new Date(`20${term.slice(3)}-07-01`) });

// Admin: accounts, lists and the people ClickUp knows.
export async function clickupSetup(actor: Actor, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  const [accounts, lists, users, offices] = await Promise.all([
    db().clickUpAccount.findMany({ select: { id: true, username: true, createdAt: true, _count: { select: { lists: true } } }, orderBy: { createdAt: "asc" } }),
    db().clickUpList.findMany({
      select: {
        id: true,
        name: true,
        path: true,
        statuses: true,
        doneStatuses: true,
        syncedAt: true,
        syncError: true,
        syncingSince: true,
        office: { select: { id: true, name: true, kind: true } },
        account: { select: { id: true, username: true } },
        _count: { select: { tasks: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db().clickUpUser.findMany({
      select: { id: true, email: true, username: true, linked: true, person: { select: { id: true, fullName: true } }, _count: { select: { tasks: true } } },
      orderBy: [{ email: "asc" }, { id: "asc" }],
    }),
    db().office.findMany({ select: { id: true, name: true, kind: true } }),
  ]);
  const committees = offices.map((o) => ({ id: o.id, kind: o.kind, label: officeLabel(o) })).sort((a, b) => (a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === "MC" ? -1 : 1));
  const people = await Promise.all(committees.map(async (c) => ({ label: c.label, people: (await currentMembers(c.id, now)).map((m) => ({ id: m.id, fullName: m.fullName })) })));
  return {
    canSeal: canSeal(),
    accounts: accounts.map((a) => ({ id: a.id, username: a.username, createdAt: a.createdAt, lists: a._count.lists })),
    lists: lists.map((l) => ({ ...l, statuses: l.statuses as ListStatus[], office: { id: l.office.id, label: officeLabel(l.office) }, tasks: l._count.tasks })),
    unlinked: users.filter((u) => u.person === null).map((u) => ({ id: u.id, email: u.email, username: u.username, linked: u.linked, tasks: u._count.tasks })),
    linked: users.filter((u) => u.person !== null).map((u) => ({ id: u.id, email: u.email, username: u.username, linked: u.linked, person: u.person! })),
    committees,
    people: people.filter((g) => g.people.length > 0),
  };
}

export async function clickupList(actor: Actor, id: string) {
  authorize(actor, { action: "platform.manage" });
  const list = await db().clickUpList.findUnique({ where: { id }, select: { id: true, name: true, path: true, officeId: true, statuses: true, doneStatuses: true } });
  return list && { ...list, statuses: list.statuses as ListStatus[] };
}

// Checked with ClickUp, then sealed. Saving the same account again replaces its token.
export async function addAccount(actor: Actor, token: string, fetcher?: Fetcher): Promise<ConnectProblem | null> {
  authorize(actor, { action: "platform.manage" });
  if (!canSeal()) return "no_key";
  if (!TOKEN_SHAPE.test(token)) return "shape";
  let me;
  try {
    me = await clickupClient(token, fetcher).me();
  } catch (error) {
    return problemOf(error);
  }
  const sealed = seal(token, tokenContext(me.id));
  const username = (me.username?.trim() || me.email?.trim() || `ClickUp user ${me.id}`).slice(0, 100);
  const account = await db().clickUpAccount.upsert({ where: { clickupId: me.id }, create: { clickupId: me.id, username }, update: { username }, select: { id: true } });
  await db().clickUpToken.upsert({ where: { accountId: account.id }, create: { accountId: account.id, sealed }, update: { sealed } });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.account", targetType: "clickup", targetId: account.id, meta: { change: "saved" } });
  return null;
}

export async function removeAccount(actor: Actor, id: string) {
  authorize(actor, { action: "platform.manage" });
  await db().clickUpAccount.delete({ where: { id } });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.account", targetType: "clickup", targetId: id, meta: { change: "removed" } });
}

async function tokenOf(accountId: string) {
  const account = await db().clickUpAccount.findUnique({ where: { id: accountId }, select: { clickupId: true, token: { select: { sealed: true } } } });
  if (!account?.token) return null;
  return unseal(account.token.sealed, tokenContext(account.clickupId));
}

export async function connectList(actor: Actor, input: { link: string; accountId: string; officeId: number }, fetcher?: Fetcher, now = new Date()): Promise<ConnectProblem | null> {
  authorize(actor, { action: "platform.manage" });
  const id = listIdFrom(input.link);
  if (!id) return "link";
  if (await db().clickUpList.findUnique({ where: { id }, select: { id: true } })) return "taken";
  if (!(await db().office.findUnique({ where: { id: input.officeId }, select: { id: true } }))) return "unexpected";
  let list;
  try {
    const token = await tokenOf(input.accountId);
    if (!token) return "account";
    list = await clickupClient(token, fetcher).list(id);
  } catch (error) {
    // The token works (it was checked on save), so a refusal here means this list is out of its reach.
    const problem = problemOf(error);
    return problem === "token" ? "access" : problem;
  }
  await db().clickUpList.create({
    data: { id, name: list.name, path: list.path, accountId: input.accountId, officeId: input.officeId, statuses: list.statuses, doneStatuses: defaultDelivered(list.statuses) },
  });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.list", targetType: "clickup", targetId: id, meta: { change: "connected" } });
  await syncClickUp(db(), now, { fetcher, listIds: [id] });
  return null;
}

export async function updateList(actor: Actor, id: string, input: { officeId: number; accountId: string | null; doneStatuses: string[] }, fetcher?: Fetcher, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  const list = await db().clickUpList.findUnique({ where: { id }, select: { statuses: true } });
  if (!list) throw new Forbidden();
  const known = (list.statuses as ListStatus[]).map((s) => s.name);
  const doneStatuses = known.filter((name) => input.doneStatuses.includes(name));
  await db().clickUpList.update({ where: { id }, data: { officeId: input.officeId, doneStatuses, ...(input.accountId ? { accountId: input.accountId } : {}) } });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.list", targetType: "clickup", targetId: id, meta: { change: "edited" } });
  await syncClickUp(db(), now, { fetcher, listIds: [id] });
}

// Stops syncing. Delivered tasks keep their hours; the rest go.
export async function removeList(actor: Actor, id: string) {
  authorize(actor, { action: "platform.manage" });
  await db().$transaction([db().clickUpTask.deleteMany({ where: { listId: id, doneOn: null } }), db().clickUpList.delete({ where: { id } })]);
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.list", targetType: "clickup", targetId: id, meta: { change: "removed" } });
}

// personId null: not a member, never matched by email again.
export async function linkUser(actor: Actor, userId: number, personId: number | null, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  if (personId !== null && !(await db().person.findUnique({ where: { id: personId }, select: { id: true } }))) throw new Forbidden();
  await db().clickUpUser.update({ where: { id: userId }, data: { personId, linked: true } });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.link", targetType: "clickup", targetId: userId, meta: { linked: personId !== null } });
  const tasks = await db().clickUpAssignee.findMany({ where: { userId }, select: { taskId: true } });
  await settleTaskHours(db(), tasks.map((t) => t.taskId), now);
}

// Back to matching by email.
export async function resetUser(actor: Actor, userId: number, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  await db().clickUpUser.update({ where: { id: userId }, data: { personId: null, linked: false } });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.link", targetType: "clickup", targetId: userId, meta: { linked: false } });
  await matchByEmail(db());
  const tasks = await db().clickUpAssignee.findMany({ where: { userId }, select: { taskId: true } });
  await settleTaskHours(db(), tasks.map((t) => t.taskId), now);
}

export async function syncClickUpNow(actor: Actor, fetcher?: Fetcher, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  await recordAudit(db(), { actorPersonId: actor.personId, action: "clickup.sync", targetType: "clickup" });
  return syncClickUp(db(), now, { fetcher });
}

// Leaders: tasks of the people whose hours they confirm, this term or still open. Never their own.
async function leadTasks(actor: Actor, now: Date, deliveredOnly: boolean) {
  if (actor.standing !== "current") return [];
  const rows = await db().clickUpAssignee.findMany({
    where: {
      user: { AND: [{ personId: { not: null } }, { personId: { not: actor.personId } }] },
      task: deliveredOnly ? { doneOn: termDays(termOf(now)) } : { OR: [{ doneOn: null }, { doneOn: termDays(termOf(now)) }] },
    },
    select: {
      userId: true,
      minutes: true,
      setBy: { select: { fullName: true } },
      user: { select: { person: { select: { id: true, fullName: true } } } },
      task: { select: { id: true, name: true, status: true, dueOn: true, doneOn: true, estimate: true, officeId: true, list: { select: { name: true } } } },
    },
  });
  const personIds = [...new Set(rows.map((r) => r.user.person!.id))];
  const positions = await db().position.findMany({ where: { personId: { in: personIds } }, select: { personId: true, officeId: true, function: true, status: true, startsOn: true, endsOn: true } });
  const leads = (personId: number, officeId: number) => {
    const functions = positions.filter((p) => p.personId === personId && p.officeId === officeId && isActive(p, now)).map((p) => p.function);
    return (functions.length > 0 ? functions : [null]).some((f) => can(actor, { action: "hours.confirm", officeId, function: f }));
  };
  return rows
    .filter((r) => leads(r.user.person!.id, r.task.officeId))
    .map((r) => ({
      taskId: r.task.id,
      userId: r.userId,
      person: r.user.person!,
      name: r.task.name,
      list: r.task.list?.name ?? null,
      status: r.task.status,
      dueOn: r.task.dueOn,
      doneOn: r.task.doneOn,
      minutes: hoursFor(r.minutes, r.task.estimate),
      fromClickUp: r.minutes === null && r.task.estimate !== null,
      setBy: r.setBy?.fullName ?? null,
    }));
}

export type LeadTask = Awaited<ReturnType<typeof leadTasks>>[number];

const byWhen = (a: LeadTask, b: LeadTask) =>
  (a.doneOn ? 0 : 1) - (b.doneOn ? 0 : 1) ||
  (a.doneOn?.getTime() ?? a.dueOn?.getTime() ?? Infinity) - (b.doneOn?.getTime() ?? b.dueOn?.getTime() ?? Infinity) ||
  a.person.fullName.localeCompare(b.person.fullName) ||
  a.name.localeCompare(b.name);

export async function tasksForHours(actor: Actor, now = new Date()) {
  const tasks = (await leadTasks(actor, now, false)).sort(byWhen);
  return { missing: tasks.filter((t) => t.minutes === null), set: tasks.filter((t) => t.minutes !== null) };
}

// Delivered tasks waiting for a leader's hours, for Home.
export const deliveredWithoutHours = cache(async (actor: Actor, now = new Date()) => (await leadTasks(actor, now, true)).filter((t) => t.minutes === null).length);

export async function setTaskHours(actor: Actor, entries: { taskId: string; userId: number; minutes: number | null }[], now = new Date()) {
  if (entries.length === 0) return 0;
  const allowed = new Map((await leadTasks(actor, now, false)).map((t) => [`${t.taskId}:${t.userId}`, t]));
  const current = await db().clickUpAssignee.findMany({ where: { OR: entries.map((e) => ({ taskId: e.taskId, userId: e.userId })) }, select: { taskId: true, userId: true, minutes: true } });
  if (entries.some((e) => !allowed.has(`${e.taskId}:${e.userId}`)) || current.length !== entries.length) throw new Forbidden();
  const changed = entries.filter((e) => current.find((c) => c.taskId === e.taskId && c.userId === e.userId)!.minutes !== e.minutes);
  for (const e of changed) {
    await db().clickUpAssignee.update({
      where: { taskId_userId: { taskId: e.taskId, userId: e.userId } },
      data: e.minutes === null ? { minutes: null, setById: null, setAt: null } : { minutes: e.minutes, setById: actor.personId, setAt: now },
    });
  }
  await settleTaskHours(db(), [...new Set(changed.map((e) => e.taskId))], now);
  return changed.length;
}

// Members: whether ClickUp knows them, and delivered tasks still waiting for hours.
export async function myClickUp(actor: Actor, now = new Date()) {
  const [lists, links, details] = await Promise.all([
    db().clickUpList.count(),
    db().clickUpUser.count({ where: { personId: actor.personId } }),
    db().personDetails.findUnique({ where: { personId: actor.personId }, select: { email: true } }),
  ]);
  const waiting =
    links === 0
      ? []
      : await db().clickUpAssignee.findMany({
          where: { user: { personId: actor.personId }, minutes: null, task: { estimate: null, doneOn: termDays(termOf(now)) } },
          select: { task: { select: { id: true, name: true, doneOn: true } } },
          orderBy: { task: { doneOn: "desc" } },
        });
  return { connected: lists > 0, linked: links > 0, email: details?.email ?? null, waiting: waiting.map((w) => ({ id: w.task.id, name: w.task.name, doneOn: w.task.doneOn! })) };
}
