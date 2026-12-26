import { MC_OFFICE_ID } from "@/lib/access/offices";
import { hasAny, inScope, NO_RIGHTS, type Rights } from "@/lib/access/rights";
import type { Access, Grant } from "@/lib/access/roles";
import { leads, notAbove } from "@/lib/growth/rules";

// Rights come from the Access page; without them only the tiers count.
export type Actor = { personId: number; standing: Exclude<Access["standing"], "none">; grants: Grant[]; rights?: Rights };

// Every position the person has held, so leaders keep seeing their office's history.
export type PersonScope = { personId: number; positions: { officeId: number; function: string | null }[] };

export type Check =
  // person.private is the emergency contact; person.signin the last sign-in.
  | { action: "person.read" | "person.private" | "person.signin"; person: PersonScope }
  | { action: "content.edit" | "access.edit" | "platform.manage" | "audit.read" | "privacy.manage" | "benefits.manage" | "recruit.rounds" }
  // A null office is an application no committee matched: national roles only.
  | { action: "recruit.see" | "recruit.move" | "recruit.interview" | "recruit.setup"; officeId: number | null }
  | { action: "onboard.manage" | "onboard.setup" | "meet.run" | "meet.attendance" | "announce.post" | "checkin.manage"; officeId: number }
  // At an MC event, LC markers mark their own LC's members.
  | { action: "event.create" | "event.mark"; officeId: number }
  // Logged hours go to the leaders of the member's function, the LCP, and people leads.
  | { action: "hours.confirm"; officeId: number; function: string | null }
  // person is the reviewee's highest role in the committee.
  | { action: "review.write"; person: Grant }
  | { action: "talent.see"; officeId: number }
  // A null office is the national view: every committee.
  | { action: "report.see" | "report.targets"; officeId: number | null }
  | { action: "policy.manage" }
  | { action: "policy.track"; officeId: number }
  // Nobody linked to a case opens it; concerns about personal data also reach the DPO.
  | { action: "case.handle"; officeId: number; personalData: boolean; linked: number[] };

export class Forbidden extends Error {
  constructor() {
    super("Forbidden");
    this.name = "Forbidden";
  }
}

// Functions whose holders look after people: full people data in their scope.
const PEOPLE_FUNCTIONS = new Set(["talent management", "member experience", "presidency"]);

const norm = (value: string | null) => (value ?? "").trim().toLowerCase();
const isPeopleFunction = (fn: string | null) => PEOPLE_FUNCTIONS.has(norm(fn));
const rightsOf = (actor: Actor) => (actor.standing === "current" ? (actor.rights ?? NO_RIGHTS) : NO_RIGHTS);
const has = (actor: Actor, ...tiers: Grant["tier"][]) => actor.grants.some((g) => tiers.includes(g.tier));

// Offices whose directory (names and roles) the actor may list; "all" for the MC.
export function directoryScope(actor: Actor): "all" | number[] {
  if (has(actor, "MCVP")) return "all";
  return [...new Set(actor.grants.filter((g) => g.tier === "LCP" || g.tier === "LCVP").map((g) => g.officeId))];
}

// Partner offers are for people who hold a position now.
export const hasBenefits = (actor: Actor) => actor.standing === "current";

export function isDirectoryLeader(actor: Actor): boolean {
  const scope = directoryScope(actor);
  return scope === "all" || scope.length > 0;
}

// Other current members see names, roles and teams in their own LCs and the MC this term.
export function memberOffices(actor: Actor): number[] {
  if (actor.standing !== "current") return [];
  return [...new Set([...actor.grants.map((g) => g.officeId), MC_OFFICE_ID])];
}

export const hasDirectory = (actor: Actor) => isDirectoryLeader(actor) || memberOffices(actor).length > 0;

// VPs see their team and their team leaders' teams: their function in their committee.
function canReadPerson(actor: Actor, person: PersonScope): boolean {
  if (person.personId === actor.personId) return true;
  return actor.grants.some((g) => {
    if (g.tier === "MCVP" && isPeopleFunction(g.function)) return true;
    const inOffice = person.positions.filter((p) => p.officeId === g.officeId);
    if (g.tier === "LCP") return inOffice.length > 0;
    if (g.tier === "LCVP" || g.tier === "MCVP") {
      return inOffice.some((p) => isPeopleFunction(g.function) || (norm(g.function) !== "" && norm(p.function) === norm(g.function)));
    }
    return false;
  });
}

// Presidents and people leads only: not the LCVP of the person's function.
function canSeePrivate(actor: Actor, person: PersonScope): boolean {
  if (person.personId === actor.personId) return true;
  return actor.grants.some((g) => {
    if (g.tier === "MCVP") return isPeopleFunction(g.function);
    const inOffice = person.positions.some((p) => p.officeId === g.officeId);
    if (g.tier === "LCP") return inOffice;
    return g.tier === "LCVP" && inOffice && isPeopleFunction(g.function);
  });
}

export function can(actor: Actor, check: Check): boolean {
  switch (check.action) {
    case "person.read":
      return canReadPerson(actor, check.person);
    case "person.private":
      return canSeePrivate(actor, check.person);
    // Presidents and VPs who can open the record, people leads included.
    case "person.signin":
      return canReadPerson(actor, check.person);
    case "content.edit":
    case "access.edit":
    case "platform.manage":
      return has(actor, "PLATFORM_ADMIN") || rightsOf(actor).admin;
    case "audit.read":
    case "privacy.manage":
      return has(actor, "PLATFORM_ADMIN", "DPO");
    case "benefits.manage":
      return actor.standing === "current" && actor.grants.some((g) => g.officeId === MC_OFFICE_ID);
    case "recruit.rounds":
      return rightsOf(actor).rounds;
    case "recruit.see":
      return inScope(rightsOf(actor).see, check.officeId);
    case "recruit.move":
      return inScope(rightsOf(actor).move, check.officeId);
    case "recruit.interview":
      return inScope(rightsOf(actor).interview, check.officeId);
    case "recruit.setup":
      return check.officeId !== null && inScope(rightsOf(actor).setup, check.officeId);
    case "onboard.manage":
      return inScope(rightsOf(actor).onboard, check.officeId);
    case "onboard.setup":
      return inScope(rightsOf(actor).onboardSetup, check.officeId);
    case "meet.run":
      return inScope(rightsOf(actor).meet, check.officeId);
    case "meet.attendance":
      return inScope(rightsOf(actor).attendance, check.officeId);
    case "event.create":
      return inScope(rightsOf(actor).events, check.officeId);
    case "event.mark": {
      const scope = rightsOf(actor).eventAttendance;
      return inScope(scope, check.officeId) || (check.officeId === MC_OFFICE_ID && hasAny(scope));
    }
    case "announce.post":
      return inScope(rightsOf(actor).announce, check.officeId);
    case "checkin.manage":
      return inScope(rightsOf(actor).checkin, check.officeId);
    case "review.write":
      return (
        actor.standing === "current" &&
        (leads(actor.grants, check.person) || (inScope(rightsOf(actor).review, check.person.officeId) && notAbove(actor.grants, check.person)))
      );
    case "talent.see":
      return inScope(rightsOf(actor).talent, check.officeId);
    case "report.see":
      return inScope(rightsOf(actor).reports, check.officeId);
    case "report.targets":
      return inScope(rightsOf(actor).targets, check.officeId);
    case "policy.manage":
      return has(actor, "PLATFORM_ADMIN") || rightsOf(actor).admin;
    case "policy.track":
      return inScope(rightsOf(actor).policies, check.officeId);
    case "case.handle":
      return (
        !check.linked.includes(actor.personId) &&
        (inScope(rightsOf(actor).cases, check.officeId) || (check.personalData && actor.standing === "current" && has(actor, "DPO")))
      );
    case "hours.confirm":
      return (
        inScope(rightsOf(actor).attendance, check.officeId) ||
        (actor.standing === "current" &&
          actor.grants.some(
            (g) => g.officeId === check.officeId && (g.tier === "LCP" || (["TEAM_LEADER", "LCVP", "MCVP"].includes(g.tier) && norm(g.function) === norm(check.function))),
          ))
      );
  }
}

export function authorize(actor: Actor, check: Check): void {
  if (!can(actor, check)) throw new Forbidden();
}
