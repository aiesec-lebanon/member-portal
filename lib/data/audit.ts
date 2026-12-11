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
  | "content.hide";

// Ids and codes only: names and free text never go into the audit log.
export type AuditEventInput = {
  actorPersonId: number | null;
  action: AuditAction;
  targetType?: "person" | "privacy_request" | "content_item" | "testimonial" | "site_text";
  targetId?: string | number;
  meta?: Record<string, string | number | boolean>;
  at?: Date;
};

export function recordAudit(prisma: Pick<PrismaClient, "auditEvent">, event: AuditEventInput) {
  const { targetId, ...rest } = event;
  return prisma.auditEvent.create({ data: { ...rest, targetId: targetId === undefined ? undefined : String(targetId) } });
}

const PAGE_SIZE = 50;

export async function listAuditEvents(actor: Actor, before?: Date) {
  authorize(actor, { action: "audit.read" });
  return db().auditEvent.findMany({
    where: before ? { at: { lt: before } } : undefined,
    orderBy: { at: "desc" },
    take: PAGE_SIZE,
  });
}
