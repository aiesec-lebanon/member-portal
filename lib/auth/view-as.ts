import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";
import { z } from "zod";

import { isNational, isRoleKey, type RoleKey, ROLES } from "@/lib/access/rights";
import { hashToken, SESSION_COOKIE } from "@/lib/auth/session";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { officeLabel } from "@/lib/format";

export const VIEW_AS_COOKIE = "__Host-view-as";
export const VIEW_AS_MS = 60 * 60 * 1000;

// Test copies only. The live site has no View as, whatever its settings say.
export function viewAsEnabled(): boolean {
  const e = env();
  return e.VIEW_AS === "on" && e.VERCEL_ENV !== "production";
}

export type ViewAs = { role: RoleKey; officeId: number; fn: string | null; label: string; exp: number; sid: string };

function sign(payload: string): string {
  const secret = env().SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return createHmac("sha256", secret).update(`view-as.${payload}`).digest("base64url");
}

// Bound to the session, so the cookie is useless in any other sign-in.
export function sealViewAs(view: ViewAs): string {
  const payload = Buffer.from(JSON.stringify(view)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function openViewAs(value: string | undefined, sessionHash: string, now = Date.now()): ViewAs | null {
  if (!value || !viewAsEnabled()) return null;
  const [payload, mac] = value.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(mac);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const view = JSON.parse(Buffer.from(payload, "base64url").toString()) as ViewAs;
    if (!isRoleKey(view.role) || view.sid !== sessionHash || view.exp <= now) return null;
    return view;
  } catch {
    return null;
  }
}

export async function viewAsChoices() {
  const [offices, functions] = await Promise.all([
    db().office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true } }),
    db().position.findMany({ where: { function: { not: null } }, distinct: ["function"], select: { function: true } }),
  ]);
  return {
    offices: offices.map((o) => ({ id: o.id, label: officeLabel(o) })).sort((a, b) => a.label.localeCompare(b.label)),
    functions: functions.map((f) => f.function!).sort(),
  };
}

const WITH_FUNCTION: Partial<Record<RoleKey, (fn: string) => string>> = {
  mcvp_other: (fn) => `MCVP ${fn}`,
  lcvp_other: (fn) => `LCVP ${fn}`,
  tl_other: (fn) => `${fn} team leader`,
  member_other: (fn) => `${fn} member`,
};

const viewInput = z.object({ role: z.string().refine(isRoleKey), officeId: z.coerce.number().int().positive().optional(), fn: z.string().trim().max(80).optional() });

// Roles named "other" need a function; LC roles need a committee.
export async function startViewAs(personId: number, raw: unknown): Promise<boolean> {
  const parsed = viewInput.safeParse(raw);
  if (!parsed.success || !viewAsEnabled()) return false;
  const role = parsed.data.role as RoleKey;
  const { offices, functions } = await viewAsChoices();
  const office = isNational(role) ? null : offices.find((o) => o.id === parsed.data.officeId);
  if (!isNational(role) && !office) return false;
  const needsFn = role.endsWith("_other");
  const fn = needsFn ? functions.find((f) => f === parsed.data.fn) : null;
  if (needsFn && !fn) return false;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const label = [fn ? WITH_FUNCTION[role]!(fn) : ROLES.find((r) => r.key === role)!.label, office?.label].filter(Boolean).join(", ");
  const view: ViewAs = { role, officeId: office?.id ?? 0, fn: fn ?? null, label, exp: Date.now() + VIEW_AS_MS, sid: hashToken(token) };
  store.set(VIEW_AS_COOKIE, sealViewAs(view), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: VIEW_AS_MS / 1000 });
  await recordAudit(db(), { actorPersonId: personId, action: "view_as.start", meta: { role: label } });
  return true;
}

export async function stopViewAs(personId: number | null): Promise<void> {
  const store = await cookies();
  if (!store.get(VIEW_AS_COOKIE)?.value) return;
  store.set(VIEW_AS_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  await recordAudit(db(), { actorPersonId: personId, action: "view_as.stop" });
}
