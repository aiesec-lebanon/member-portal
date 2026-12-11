import "server-only";

import { type Actor, can, directoryScope, Forbidden } from "@/lib/access/policy";
import { isActive } from "@/lib/access/roles";
import { db } from "@/lib/db";
import type { OfficeKind } from "@/lib/generated/prisma/enums";

export const PAGE_SIZE = 25;

type Office = { id: number; name: string; kind: OfficeKind };
export type DirectoryRow = { id: number; fullName: string; title: string; office: Office; canOpen: boolean };
export type DirectoryFilter = { q?: string; officeId?: number; fn?: string; page?: number };
export type Directory = {
  rows: DirectoryRow[];
  total: number;
  page: number;
  pages: number;
  offices: Office[];
  functions: string[];
  syncedAt: Date | null;
};

const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// One entry per function regardless of case, preferring a capitalised spelling.
function uniqueFunctions(values: (string | null)[]): string[] {
  const byKey = new Map<string, string>();
  for (const value of values) {
    const fn = value?.trim();
    if (!fn) continue;
    const seen = byKey.get(norm(fn));
    if (!seen || (seen[0] === seen[0].toLowerCase() && fn[0] !== fn[0].toLowerCase())) byKey.set(norm(fn), fn);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

// Everyone holding a position now, in the offices the actor's directory covers.
export async function listDirectory(actor: Actor, filter: DirectoryFilter, now = new Date()): Promise<Directory> {
  const scope = directoryScope(actor);
  if (scope !== "all" && scope.length === 0) throw new Forbidden();

  const [positions, lastSync] = await Promise.all([
    db().position.findMany({
      where: {
        ...(scope === "all" ? {} : { officeId: { in: scope } }),
        person: { purgedAt: null },
        OR: [{ endsOn: null }, { endsOn: { gte: startOfUtcDay(now) } }],
      },
      include: { office: { select: { id: true, name: true, kind: true } }, person: { select: { id: true, fullName: true } } },
      orderBy: [{ startsOn: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    }),
    db().syncRun.findFirst({ where: { status: "SUCCEEDED" }, orderBy: { finishedAt: "desc" }, select: { finishedAt: true } }),
  ]);
  const active = positions.filter((p) => isActive({ ...p, officeKind: p.office.kind }, now));

  const offices = [...new Map(active.map((p) => [p.office.id, p.office])).values()].sort(
    (a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "MC" ? -1 : 1),
  );
  const functions = uniqueFunctions(active.map((p) => p.function));

  const q = norm(filter.q);
  const matching = active.filter(
    (p) =>
      (!filter.officeId || p.officeId === filter.officeId) &&
      (!filter.fn || norm(p.function) === norm(filter.fn)) &&
      (!q || norm(p.person.fullName).includes(q) || String(p.personId) === q),
  );

  const byPerson = new Map<number, DirectoryRow>();
  for (const p of matching) {
    if (byPerson.has(p.personId)) continue;
    const held = active.filter((a) => a.personId === p.personId);
    byPerson.set(p.personId, {
      id: p.personId,
      fullName: p.person.fullName,
      title: p.title,
      office: p.office,
      canOpen: can(actor, { action: "person.read", person: { personId: p.personId, positions: held } }),
    });
  }
  const rows = [...byPerson.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const requested = filter.page !== undefined && Number.isFinite(filter.page) ? Math.trunc(filter.page) : 1;
  const page = Math.min(Math.max(1, requested), pages);
  return {
    rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: rows.length,
    page,
    pages,
    offices,
    functions,
    syncedAt: lastSync?.finishedAt ?? null,
  };
}
