import { MC_OFFICE_ID } from "@/lib/access/offices";
import type { Access, Grant } from "@/lib/access/roles";

export type Actor = { personId: number; standing: Exclude<Access["standing"], "none">; grants: Grant[] };

// Every position the person has held, so leaders keep seeing their office's history.
export type PersonScope = { personId: number; positions: { officeId: number; function: string | null }[] };

export type Check =
  // person.private covers the emergency contact and last sign-in.
  | { action: "person.read" | "person.private"; person: PersonScope }
  | { action: "content.edit" | "rules.edit" | "audit.read" | "privacy.manage" | "benefits.manage" };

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

function canReadPerson(actor: Actor, person: PersonScope): boolean {
  if (person.personId === actor.personId) return true;
  return actor.grants.some((g) => {
    if (g.tier === "MCVP") return isPeopleFunction(g.function);
    const inOffice = person.positions.filter((p) => p.officeId === g.officeId);
    if (g.tier === "LCP") return inOffice.length > 0;
    if (g.tier === "LCVP") {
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
    case "content.edit":
    case "rules.edit":
      return has(actor, "PLATFORM_ADMIN");
    case "audit.read":
    case "privacy.manage":
      return has(actor, "PLATFORM_ADMIN", "DPO");
    case "benefits.manage":
      return actor.standing === "current" && actor.grants.some((g) => g.officeId === MC_OFFICE_ID);
  }
}

export function authorize(actor: Actor, check: Check): void {
  if (!can(actor, check)) throw new Forbidden();
}
