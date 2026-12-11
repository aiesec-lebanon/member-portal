import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { FIXED, isNational, isRight, isRoleKey, NATIONAL_RIGHTS, type RightRow } from "@/lib/access/rights";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";

export async function getAccessMatrix(actor: Actor): Promise<RightRow[]> {
  authorize(actor, { action: "access.edit" });
  return db().accessRight.findMany({ select: { role: true, right: true } });
}

// Replaces the whole matrix. Unknown pairs and national rights on LC roles are dropped; the MCM IM stays admin.
export async function saveAccessMatrix(actor: Actor, rows: RightRow[]): Promise<number> {
  authorize(actor, { action: "access.edit" });
  const valid = rows.filter((r) => isRoleKey(r.role) && isRight(r.right) && (isNational(r.role) || !NATIONAL_RIGHTS.has(r.right)));
  const unique = [...new Map([...valid, FIXED].map((r) => [`${r.role}|${r.right}`, r])).values()];
  await db().$transaction(async (tx) => {
    await tx.accessRight.deleteMany();
    await tx.accessRight.createMany({ data: unique });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "access.update", meta: { rights: unique.length } });
  });
  return unique.length;
}
