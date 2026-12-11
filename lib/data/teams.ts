import "server-only";

import { type Actor, can, directoryScope, Forbidden, isDirectoryLeader, memberOffices } from "@/lib/access/policy";
import { type AccessPosition, type AccessRule, isActive, ruleMatches } from "@/lib/access/roles";
import { db } from "@/lib/db";
import { termOf } from "@/lib/format";
import type { OfficeKind } from "@/lib/generated/prisma/enums";

type Office = { id: number; name: string; kind: OfficeKind };
export type TeamMember = { id: number; fullName: string; title: string; lead: boolean; canOpen: boolean; self: boolean };
export type Team = { fn: string; people: TeamMember[] };
export type Teams = {
  offices: Office[];
  office: Office;
  term: string;
  currentTerm: string;
  // Newest first; members only ever get the current term.
  terms: string[];
  presidents: TeamMember[];
  teams: Team[];
  count: number;
  // Leads this committee: past terms and record links. A leader of one LC is a member everywhere else.
  leads: boolean;
  // Leads somewhere, so the list view is open.
  leader: boolean;
};

const NO_FUNCTION = "Other roles";
const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

// Terms run July to June: "26.27" starts on 1 July 2026.
function termRange(term: string): [Date, Date] {
  const start = 2000 + Number(term.slice(0, 2));
  return [new Date(Date.UTC(start, 6, 1)), new Date(Date.UTC(start + 1, 5, 30))];
}

function termsSpanned(p: { startsOn: Date | null; endsOn: Date | null }, now: Date): string[] {
  const first = p.startsOn ?? p.endsOn ?? now;
  const last = p.endsOn && p.endsOn < now ? p.endsOn : now > first ? now : first;
  const terms: string[] = [];
  for (let year = Number(termOf(first).slice(0, 2)); year <= Number(termOf(last).slice(0, 2)); year++) {
    terms.push(`${String(year).padStart(2, "0")}.${String((year + 1) % 100).padStart(2, "0")}`);
  }
  return terms;
}

// Higher ranks lead their team. The president sits apart from the teams.
function rankOf(position: AccessPosition, rules: AccessRule[]): { rank: number; president: boolean } {
  const matched = rules.filter((r) => ruleMatches(r, position));
  const president = matched.some((r) => r.tier === "LCP" || (r.tier === "MCVP" && norm(r.scopeFunction) === "presidency"));
  if (president) return { rank: 3, president };
  if (matched.some((r) => r.tier === "LCVP" || r.tier === "MCVP")) return { rank: 2, president };
  return { rank: matched.some((r) => r.tier === "TEAM_LEADER") ? 1 : 0, president };
}

const byOffice = (a: Office, b: Office) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "MC" ? -1 : 1);

// Who held a role in one committee in one term, grouped by function. Members see names only, this term, in their own committees.
export async function listTeams(actor: Actor, request: { officeId?: number; term?: string }, now = new Date()): Promise<Teams> {
  const leader = isDirectoryLeader(actor);
  const led = directoryScope(actor);
  const scope = led === "all" ? "all" : [...new Set([...led, ...memberOffices(actor)])];
  if (scope !== "all" && scope.length === 0) throw new Forbidden();

  const offices = (await db().office.findMany({ where: scope === "all" ? {} : { id: { in: scope } }, select: { id: true, name: true, kind: true } })).sort(byOffice);
  const own = actor.grants.map((g) => g.officeId);
  const office =
    offices.find((o) => o.id === request.officeId) ?? offices.find((o) => o.kind === "LC" && own.includes(o.id)) ?? offices.find((o) => own.includes(o.id)) ?? offices[0];
  if (!office) throw new Forbidden();

  const [positions, rules] = await Promise.all([
    db().position.findMany({ where: { officeId: office.id, person: { purgedAt: null } }, include: { person: { select: { fullName: true } } } }),
    db().roleRule.findMany({ where: { active: true } }),
  ]);

  const currentTerm = termOf(now);
  const leads = led === "all" || led.includes(office.id);
  const terms = leads ? [...new Set(positions.flatMap((p) => termsSpanned(p, now)))].sort().reverse() : [currentTerm];
  const term = request.term && terms.includes(request.term) ? request.term : currentTerm;
  const [from, to] = termRange(term);
  const withKind = (p: (typeof positions)[number]): AccessPosition => ({ ...p, officeKind: office.kind });
  const held = positions.filter((p) =>
    term === currentTerm ? isActive(withKind(p), now) : (p.startsOn ?? from) <= to && (p.endsOn ?? to) >= from,
  );

  // A leader may open someone they can read anywhere, so their other positions count too.
  const everywhere = leader
    ? await db().position.findMany({ where: { personId: { in: [...new Set(held.map((p) => p.personId))] } }, select: { personId: true, officeId: true, function: true } })
    : [];
  const canOpen = (personId: number) =>
    personId === actor.personId || (leader && can(actor, { action: "person.read", person: { personId, positions: everywhere.filter((p) => p.personId === personId) } }));

  const presidents = new Map<number, TeamMember>();
  const teams = new Map<string, { fn: string; people: Map<number, { member: TeamMember; rank: number }> }>();
  for (const p of held) {
    const { rank, president } = rankOf(withKind(p), rules);
    const member = { id: p.personId, fullName: p.person.fullName, title: p.title, lead: rank >= 2, canOpen: canOpen(p.personId), self: p.personId === actor.personId };
    if (president) {
      presidents.set(p.personId, member);
      continue;
    }
    const fn = p.function?.trim() || NO_FUNCTION;
    const team = teams.get(norm(fn)) ?? { fn, people: new Map() };
    // Prefer a capitalised spelling when EXPA spells a function two ways.
    if (team.fn[0] === team.fn[0].toLowerCase() && fn[0] !== fn[0].toLowerCase()) team.fn = fn;
    const seen = team.people.get(p.personId);
    if (!seen || seen.rank < rank) team.people.set(p.personId, { member, rank });
    teams.set(norm(fn), team);
  }

  const sorted = [...teams.values()]
    .sort((a, b) => (a.fn === NO_FUNCTION ? 1 : b.fn === NO_FUNCTION ? -1 : a.fn.localeCompare(b.fn)))
    .map(({ fn, people }) => ({
      fn,
      people: [...people.values()].sort((a, b) => b.rank - a.rank || a.member.fullName.localeCompare(b.member.fullName)).map((p) => p.member),
    }));
  return {
    offices,
    office,
    term,
    currentTerm,
    terms,
    presidents: [...presidents.values()].sort((a, b) => a.fullName.localeCompare(b.fullName)),
    teams: sorted,
    count: new Set(held.map((p) => p.personId)).size,
    leads,
    leader,
  };
}
