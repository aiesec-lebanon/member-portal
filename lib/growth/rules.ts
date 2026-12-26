import type { Grant } from "@/lib/access/roles";
import type { NextTermAim, Tier } from "@/lib/generated/prisma/enums";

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

// The term's first day and the next term's first day, as YYYY-MM-DD.
export function termDays(term: string): { from: string; to: string } {
  return { from: `20${term.slice(0, 2)}-07-01`, to: `20${term.slice(3)}-07-01` };
}

// An MC manager leads like an MCVP but keeps the title MCM.
export function roleLabel(role: Grant, title = ""): string {
  const fn = role.function ?? "";
  if (rank(role) === WHOLE_COMMITTEE) return role.tier === "MCVP" ? "MCP" : "LCP";
  if (role.tier === "MCVP" && /\bmcm\b/i.test(title)) return `MCM ${fn}`.trim();
  if (role.tier === "MCVP" || role.tier === "LCVP") return `${role.tier} ${fn}`.trim();
  if (role.tier === "TEAM_LEADER") return fn ? `Team leader, ${fn}` : "Team leader";
  return fn ? `Team member, ${fn}` : "Team member";
}

// Whether a next-term plan points at a leader's seat; no function named means any.
export function wantsSeat(plan: { aim: NextTermAim; function: string | null }, seat: Grant, mc: boolean): boolean {
  const sameFunction = !plan.function || norm(plan.function) === norm(seat.function);
  if (mc) return plan.aim === "MC" && (rank(seat) === WHOLE_COMMITTEE || sameFunction);
  if (rank(seat) === WHOLE_COMMITTEE) return plan.aim === "LCP";
  if (seat.tier === "LCVP") return plan.aim === "LCVP" && sameFunction;
  if (seat.tier === "TEAM_LEADER") return plan.aim === "LEAD_TEAM" && sameFunction;
  return false;
}
