import { isActive } from "@/lib/access/roles";
import { ClickUpError, type ClickUpPerson, type ClickUpTask, clickupClient } from "@/lib/clickup/client";
import { deliveredOn, estimateMinutes, hoursFor, isDelivered } from "@/lib/clickup/rules";
import { beirutDay } from "@/lib/format";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { log } from "@/lib/log";
import { SealError, unseal } from "@/lib/security/seal";

type Options = { fetcher?: typeof fetch; key?: string; listIds?: string[] };
type SyncedList = { id: string; officeId: number; doneStatuses: string[] };

const RUNNING_FOR_MS = 10 * 60_000;

export const tokenContext = (clickupId: number) => `clickup-account:${clickupId}`;

class NoAccount extends Error {}

// Each list on its own: one failing list never stops the others.
export async function syncClickUp(prisma: PrismaClient, now = new Date(), options: Options = {}) {
  const lists = await prisma.clickUpList.findMany({
    where: options.listIds ? { id: { in: options.listIds } } : {},
    select: { id: true, officeId: true, doneStatuses: true, account: { select: { clickupId: true, token: { select: { sealed: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const result = { lists: lists.length, tasks: 0, failed: 0, busy: 0 };
  for (const list of lists) {
    const claimed = await prisma.clickUpList.updateMany({
      where: { id: list.id, OR: [{ syncingSince: null }, { syncingSince: { lt: new Date(now.getTime() - RUNNING_FOR_MS) } }] },
      data: { syncingSince: new Date() },
    });
    if (claimed.count === 0) {
      result.busy++;
      continue;
    }
    let error: string | null = null;
    try {
      if (!list.account?.token) throw new NoAccount();
      const token = unseal(list.account.token.sealed, tokenContext(list.account.clickupId), options.key);
      const fetched = await clickupClient(token, options.fetcher).tasks(list.id);
      result.tasks += await saveTasks(prisma, list, fetched, now);
    } catch (e) {
      error = e instanceof ClickUpError || e instanceof SealError ? e.code : e instanceof NoAccount ? "no_account" : "unexpected";
      if (error === "unexpected") log.error("clickup.sync_failed", { error: e, listId: list.id });
      else log.warn("clickup.sync_failed", { code: error, listId: list.id });
      result.failed++;
    } finally {
      await prisma.clickUpList.update({ where: { id: list.id }, data: { syncingSince: null, syncError: error, ...(error ? {} : { syncedAt: new Date() }) } });
    }
  }
  return result;
}

async function saveTasks(prisma: PrismaClient, list: SyncedList, fetched: ClickUpTask[], now: Date) {
  await saveUsers(prisma, fetched.flatMap((t) => t.assignees));
  await matchByEmail(prisma);

  const ids = fetched.map((t) => t.id);
  const known = new Map(
    (
      await prisma.clickUpTask.findMany({
        where: { OR: [{ id: { in: ids } }, { listId: list.id }] },
        select: { id: true, listId: true, doneOn: true, assignees: { select: { userId: true } } },
      })
    ).map((t) => [t.id, t]),
  );
  for (const t of fetched) {
    const kept = known.get(t.id);
    const data = {
      listId: list.id,
      officeId: list.officeId,
      name: t.name,
      status: t.status.slice(0, 100),
      dueOn: t.dueAt === null ? null : beirutDay(new Date(t.dueAt)),
      doneOn: deliveredOn(isDelivered(t.status, list.doneStatuses), t, kept?.doneOn ?? null, now),
      estimate: estimateMinutes(t.estimateMs),
      seenAt: now,
    };
    await prisma.clickUpTask.upsert({ where: { id: t.id }, create: { id: t.id, ...data }, update: data });
    const assigned = new Set(t.assignees.map((a) => a.id));
    const had = new Set(kept?.assignees.map((a) => a.userId) ?? []);
    const gone = [...had].filter((id) => !assigned.has(id));
    const added = [...assigned].filter((id) => !had.has(id));
    if (gone.length > 0) await prisma.clickUpAssignee.deleteMany({ where: { taskId: t.id, userId: { in: gone } } });
    if (added.length > 0) await prisma.clickUpAssignee.createMany({ data: added.map((userId) => ({ taskId: t.id, userId })), skipDuplicates: true });
  }

  // Gone from the list (deleted, archived or moved away): delivered tasks stay as last seen.
  const seen = new Set(ids);
  const missing = [...known.values()].filter((t) => t.listId === list.id && !seen.has(t.id));
  const dropped = missing.filter((t) => t.doneOn === null).map((t) => t.id);
  if (dropped.length > 0) await prisma.clickUpTask.deleteMany({ where: { id: { in: dropped } } });
  await prisma.clickUpTask.updateMany({ where: { listId: list.id, officeId: { not: list.officeId } }, data: { officeId: list.officeId } });
  await settleTaskHours(prisma, [...ids, ...missing.filter((t) => t.doneOn !== null).map((t) => t.id)], now);
  return fetched.length;
}

async function saveUsers(prisma: PrismaClient, people: ClickUpPerson[]) {
  const unique = new Map(people.map((p) => [p.id, p]));
  for (const p of unique.values()) {
    const data = { email: p.email?.trim().toLowerCase().slice(0, 320) || null, username: p.username?.trim().slice(0, 100) || null };
    await prisma.clickUpUser.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });
  }
}

// Only an email exactly one member has on their profile. Admin links and unlinks are never redone.
export async function matchByEmail(prisma: PrismaClient) {
  const open = await prisma.clickUpUser.findMany({ where: { personId: null, linked: false, email: { not: null } }, select: { id: true, email: true } });
  if (open.length === 0) return;
  const owners = new Map<string, Set<number>>();
  for (const d of await prisma.personDetails.findMany({ where: { email: { not: null } }, select: { personId: true, email: true } })) {
    const email = d.email!.trim().toLowerCase();
    owners.set(email, (owners.get(email) ?? new Set()).add(d.personId));
  }
  for (const user of open) {
    const ids = owners.get(user.email!);
    if (ids?.size === 1) await prisma.clickUpUser.update({ where: { id: user.id }, data: { personId: [...ids][0] } });
  }
}

const key = (taskId: string, personId: number) => `${taskId}:${personId}`;

// Keeps hour_logs in step: one confirmed row per linked person on a delivered task with hours.
export async function settleTaskHours(prisma: PrismaClient, taskIds: string[], now = new Date()) {
  if (taskIds.length === 0) return;
  const tasks = await prisma.clickUpTask.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, name: true, officeId: true, doneOn: true, estimate: true, assignees: { select: { minutes: true, setById: true, setAt: true, user: { select: { personId: true } } } } },
  });
  const personIds = [...new Set(tasks.flatMap((t) => t.assignees.map((a) => a.user.personId)).filter((id): id is number => id !== null))];
  const positions = await prisma.position.findMany({
    where: { personId: { in: personIds } },
    select: { personId: true, officeId: true, function: true, status: true, startsOn: true, endsOn: true },
  });
  const functionIn = (personId: number, officeId: number) => {
    const held = positions.filter((p) => p.personId === personId && p.officeId === officeId);
    return (held.find((p) => isActive(p, now)) ?? held[0])?.function ?? null;
  };

  const desired = new Map<string, { personId: number; taskId: string; officeId: number; function: string | null; workedOn: Date; minutes: number; what: string; decidedById: number | null; decidedAt: Date }>();
  for (const task of tasks) {
    if (!task.doneOn) continue;
    for (const a of task.assignees) {
      const minutes = hoursFor(a.minutes, task.estimate);
      const personId = a.user.personId;
      if (personId === null || !minutes) continue;
      const before = desired.get(key(task.id, personId));
      if (before && before.minutes >= minutes) continue;
      desired.set(key(task.id, personId), {
        personId,
        taskId: task.id,
        officeId: task.officeId,
        function: functionIn(personId, task.officeId),
        workedOn: task.doneOn,
        minutes,
        what: task.name,
        decidedById: a.setById,
        decidedAt: a.setAt ?? now,
      });
    }
  }

  const existing = await prisma.hourLog.findMany({
    where: { taskId: { in: taskIds } },
    select: { id: true, taskId: true, personId: true, officeId: true, function: true, workedOn: true, minutes: true, what: true, decidedById: true },
  });
  const stale = existing.filter((e) => !desired.has(key(e.taskId!, e.personId))).map((e) => e.id);
  if (stale.length > 0) await prisma.hourLog.deleteMany({ where: { id: { in: stale } } });
  for (const row of desired.values()) {
    const e = existing.find((x) => x.taskId === row.taskId && x.personId === row.personId);
    if (!e) {
      await prisma.hourLog.create({ data: { ...row, category: "PROJECT", status: "CONFIRMED" } });
      continue;
    }
    const changed =
      e.minutes !== row.minutes || e.workedOn.getTime() !== row.workedOn.getTime() || e.officeId !== row.officeId || e.what !== row.what || e.function !== row.function || e.decidedById !== row.decidedById;
    if (changed) await prisma.hourLog.update({ where: { id: e.id }, data: row });
  }
}
