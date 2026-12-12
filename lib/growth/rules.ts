import type { Grant } from "@/lib/access/roles";
import type { Tier } from "@/lib/generated/prisma/enums";

const norm = (value: string | null) => (value ?? "").trim().toLowerCase();

const RANK: Partial<Record<Tier, number>> = { MEMBER: 0, TEAM_LEADER: 1, LCVP: 2, MCVP: 2, LCP: 3 };
const WHOLE_COMMITTEE = 3;

// The MCP leads the MC the way an LCP leads an LC.
export function rank(grant: Grant): number {
  if (grant.tier === "MCVP" && norm(grant.function) === "presidency") return WHOLE_COMMITTEE;
  return RANK[grant.tier] ?? -1;
}

export function topGrant(grants: Grant[]): Grant | null {
  return grants.reduce<Grant | null>((top, g) => (rank(g) > (top ? rank(top) : -1) ? g : top), null);
}

// A leader above them in the same committee: of their function, or of the whole committee.
export function leads(actor: Grant[], person: Grant): boolean {
  return actor.some(
    (g) =>
      g.officeId === person.officeId &&
      rank(g) > rank(person) &&
      (rank(g) === WHOLE_COMMITTEE || (norm(g.function) !== "" && norm(g.function) === norm(person.function))),
  );
}

// Holders of Review people don't review those who rank above them in that committee.
export function notAbove(actor: Grant[], person: Grant): boolean {
  const mine = topGrant(actor.filter((g) => g.officeId === person.officeId));
  return mine === null || rank(mine) >= rank(person);
}

export function nextTerm(term: string): string {
  const start = (Number(term.slice(0, 2)) + 1) % 100;
  const yy = (n: number) => String(n % 100).padStart(2, "0");
  return `${yy(start)}.${yy(start + 1)}`;
}
