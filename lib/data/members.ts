import "server-only";

import { isActive, ruleMatches } from "@/lib/access/roles";
import { db } from "@/lib/db";

export const LEADER_TIERS: ReadonlySet<string> = new Set(["TEAM_LEADER", "LCVP", "LCP", "MCVP"]);
export const norm = (value: string | null) => (value ?? "").trim().toLowerCase();

export type Member = { id: number; fullName: string; functions: string[]; leads: boolean; since: Date | null };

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
    const m = members.get(p.personId) ?? { id: p.personId, fullName: p.person.fullName, functions: [], leads: false, since: null };
    if (p.function) m.functions.push(p.function);
    m.leads ||= rules.some((r) => LEADER_TIERS.has(r.tier) && ruleMatches(r, position));
    if (p.startsOn && (!m.since || p.startsOn < m.since)) m.since = p.startsOn;
    members.set(p.personId, m);
  }
  return [...members.values()].sort((a, b) => a.fullName.localeCompare(b.fullName));
}
