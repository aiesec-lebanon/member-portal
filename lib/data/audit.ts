import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { db } from "@/lib/db";
import type { PrismaClient } from "@/lib/generated/prisma/client";

export type AuditAction =
  | "auth.sign_in"
  | "auth.denied"
  | "privacy.export"
  | "privacy.request"
  | "privacy.close"
  | "content.create"
  | "content.update"
  | "content.delete"
  | "content.reorder"
  | "content.show"
  | "content.hide"
  | "offer.create"
  | "offer.update"
  | "offer.delete"
  | "person.details_update"
  | "forms.test"
  | "recruitment.receive"
  | "recruitment.move"
  | "recruitment.decide"
  | "recruitment.transfer"
  | "recruitment.add_kept"
  | "recruitment.schedule"
  | "recruitment.task_link"
  | "recruitment.score"
  | "recruitment.setup"
  | "recruitment.round"
  | "recruitment.cvs_done"
  | "access.update"
  | "recruitment.delete"
  | "onboarding.setup"
  | "view_as.start"
  | "view_as.stop"
  | "policy.save"
  | "policy.retire"
  | "policy.restore"
  | "case.raise"
  | "case.open"
  | "case.note"
  | "case.take"
  | "case.move"
  | "case.close"
  | "case.reopen"
  | "case.link"
  | "case.unlink"
  | "case.delete"
  | "calendar.link"
  | "calendar.unlink"
  | "sync.run"
  | "bug.status"
  | "clickup.account"
  | "clickup.list"
  | "clickup.link"
  | "clickup.sync";

// Ids and codes only: names and free text never go into the audit log.
export type AuditEventInput = {
  actorPersonId: number | null;
  action: AuditAction;
  targetType?: "person" | "privacy_request" | "content_item" | "testimonial" | "site_text" | "offer" | "application" | "round" | "office" | "policy" | "case" | "bug_report" | "clickup";
  targetId?: string | number;
  meta?: Record<string, string | number | boolean>;
  at?: Date;
};

export function recordAudit(prisma: Pick<PrismaClient, "auditEvent">, event: AuditEventInput) {
  const { targetId, ...rest } = event;
  return prisma.auditEvent.create({ data: { ...rest, targetId: targetId === undefined ? undefined : String(targetId) } });
}

export const AUDIT_PAGE_SIZE = 50;

export async function listAuditEvents(actor: Actor, before?: Date) {
  authorize(actor, { action: "audit.read" });
  const events = await db().auditEvent.findMany({
    where: before ? { at: { lt: before } } : undefined,
    orderBy: { at: "desc" },
    take: AUDIT_PAGE_SIZE,
  });
  const ids = [...new Set(events.flatMap((e) => (e.actorPersonId === null ? [] : [e.actorPersonId])))];
  const people = await db().person.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true } });
  const names = new Map(people.map((p) => [p.id, p.fullName]));
  return events.map((e) => ({ ...e, actorName: e.actorPersonId === null ? null : (names.get(e.actorPersonId) ?? null) }));
}
