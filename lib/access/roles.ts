import type { OfficeKind, Tier } from "@/lib/generated/prisma/enums";

export type AccessPosition = {
  officeId: number;
  officeKind: OfficeKind;
  title: string;
  roleName: string | null;
  function: string | null;
  status: string | null;
  startsOn: Date | null;
  endsOn: Date | null;
};

export type AccessRule = {
  roleName: string | null;
  titleContains: string | null;
  officeKind: OfficeKind | null;
  tier: Tier;
  scopeFunction: string | null;
  active: boolean;
};

export type Grant = { tier: Tier; officeId: number; function: string | null };

export type Access = { standing: "current" | "alumni" | "none"; grants: Grant[] };

const norm = (value: string | null) => (value ?? "").trim().toLowerCase();

const words = (value: string | null) => ` ${norm(value).replace(/[^a-z0-9]+/g, " ")} `;

export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// EXPA often leaves a finished position "active", so the end date decides too.
export function isActive(position: Pick<AccessPosition, "status" | "startsOn" | "endsOn">, now: Date): boolean {
  return (
    (position.status === null || norm(position.status) === "active") &&
    (position.startsOn === null || position.startsOn <= now) &&
    (position.endsOn === null || position.endsOn >= startOfUtcDay(now))
  );
}

export function ruleMatches(rule: AccessRule, position: AccessPosition): boolean {
  const role = norm(rule.roleName);
  const title = norm(rule.titleContains);
  // A rule that names neither a role nor a title would match everyone.
  if (!rule.active || (!role && !title)) return false;
  return (
    (rule.officeKind === null || rule.officeKind === position.officeKind) &&
    (!role || role === norm(position.roleName)) &&
    (!title || words(position.title).includes(words(title)))
  );
}

// Positions must already be limited to offices under AIESEC in Lebanon.
export function resolveAccess(positions: AccessPosition[], rules: AccessRule[], now: Date): Access {
  const active = positions.filter((p) => isActive(p, now));
  if (active.length === 0) {
    const started = positions.some((p) => p.startsOn === null || p.startsOn <= now);
    return { standing: started ? "alumni" : "none", grants: [] };
  }

  const grants = new Map<string, Grant>();
  const add = (grant: Grant) => grants.set(`${grant.tier}|${grant.officeId}|${norm(grant.function)}`, grant);
  for (const position of active) {
    add({ tier: "MEMBER", officeId: position.officeId, function: position.function });
    for (const rule of rules.filter((r) => ruleMatches(r, position))) {
      add({ tier: rule.tier, officeId: position.officeId, function: rule.scopeFunction ?? position.function });
    }
  }
  return { standing: "current", grants: [...grants.values()] };
}
