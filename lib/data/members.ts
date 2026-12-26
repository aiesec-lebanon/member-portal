import "server-only";

import { type Grant, isActive, resolveAccess, ruleMatches } from "@/lib/access/roles";
import { db } from "@/lib/db";
import { storedPositions } from "@/lib/data/people";
import { rank } from "@/lib/growth/rules";

export const LEADER_TIERS: ReadonlySet<string> = new Set(["TEAM_LEADER", "LCVP", "LCP", "MCVP"]);
export const norm = (value: string | null) => (value ?? "").trim().toLowerCase();

// role is their highest role in this committee, and title the position it comes from.
export type Member = { id: number; fullName: string; functions: string[]; leads: boolean; since: Date | null; role: Grant; title: string };

// People who hold a position in the committee now, with their functions, whether they lead, and when their roles began.
export async function currentMembers(officeId: number, now: Date): Promise<Member[]> {
  const [positions, rules] = await Promise.all([
    db().position.findMany({
      where: { officeId, person: { purgedAt: null } },
      include: { office: { select: { kind: true } }, person: { select: { fullName: true } } },
    }),
    db().roleRule.findMany({ where: { active: true } }),
  ]);
  const members = new Map<number, Member>();
  for (const p of positions) {
    const position = { ...p, officeKind: p.office.kind };
    if (!isActive(position, now)) continue;
    const m = members.get(p.personId) ?? {
      id: p.personId,
      fullName: p.person.fullName,
      functions: [],
      leads: false,
      since: null,
      role: { tier: "MEMBER", officeId, function: p.function },
      title: p.title,
    };
    if (p.function) m.functions.push(p.function);
    const matching = rules.filter((r) => ruleMatches(r, position));
    m.leads ||= matching.some((r) => LEADER_TIERS.has(r.tier));
    for (const grant of [{ tier: "MEMBER" as const, officeId, function: p.function }, ...matching.map((r) => ({ tier: r.tier, officeId, function: r.scopeFunction ?? p.function }))]) {
      if (rank(grant) > rank(m.role)) {
        m.role = grant;
        m.title = p.title;
      }
    }
    if (p.startsOn && (!m.since || p.startsOn < m.since)) m.since = p.startsOn;
    members.set(p.personId, m);
  }
  return [...members.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
}

// The roles someone holds now, in every committee.
export async function currentRoles(personId: number, now: Date): Promise<Grant[]> {
  const [positions, rules] = await Promise.all([storedPositions(db(), personId), db().roleRule.findMany({ where: { active: true } })]);
  return resolveAccess(positions, rules, now).grants;
}
