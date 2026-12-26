import "server-only";

import { cache } from "react";

import { type Actor, authorize, can } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { BUGS_PER_DAY, type BugInput, type BugStatus, OPEN_BUGS } from "@/lib/platform/bugs";
import type { PreparedImage } from "@/lib/platform/images";

const DAY_MS = 86_400_000;

export async function allowBugReport(actor: Actor, now = new Date()) {
  const sent = await db().bugReport.count({ where: { reporterId: actor.personId, createdAt: { gt: new Date(now.getTime() - DAY_MS) } } });
  return sent < BUGS_PER_DAY;
}

export async function reportBug(actor: Actor, input: BugInput & { browser: string | null }, image: PreparedImage | null) {
  return db().bugReport.create({
    data: { reporterId: actor.personId, ...input, image: image ? { create: image } : undefined },
    select: { id: true },
  });
}

export function myBugReports(actor: Actor) {
  return db().bugReport.findMany({
    where: { reporterId: actor.personId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, what: true, page: true, status: true, createdAt: true, image: { select: { reportId: true } } },
  });
}

export async function listBugReports(actor: Actor, open: boolean) {
  authorize(actor, { action: "platform.manage" });
  return db().bugReport.findMany({
    where: { status: open ? { in: OPEN_BUGS } : { notIn: OPEN_BUGS } },
    orderBy: open ? [{ status: "asc" }, { createdAt: "desc" }] : { updatedAt: "desc" },
    take: open ? undefined : 50,
    select: {
      id: true,
      what: true,
      page: true,
      browser: true,
      status: true,
      createdAt: true,
      reporter: { select: { id: true, fullName: true } },
      image: { select: { width: true, height: true } },
    },
  });
}

// The menu and Home both ask: once per request.
export const newBugCount = cache(async (actor: Actor) => {
  if (!can(actor, { action: "platform.manage" })) return 0;
  return db().bugReport.count({ where: { status: "NEW" } });
});

export async function setBugStatus(actor: Actor, id: string, status: BugStatus) {
  authorize(actor, { action: "platform.manage" });
  await db().$transaction(async (tx) => {
    const { count } = await tx.bugReport.updateMany({ where: { id }, data: { status } });
    if (count) await recordAudit(tx, { actorPersonId: actor.personId, action: "bug.status", targetType: "bug_report", targetId: id, meta: { status } });
  });
}

export async function bugImage(actor: Actor, id: string) {
  authorize(actor, { action: "platform.manage" });
  return db().bugImage.findUnique({ where: { reportId: id }, select: { bytes: true } });
}
