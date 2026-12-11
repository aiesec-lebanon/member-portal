import { MC_OFFICE_ID } from "@/lib/access/offices";
import type { Access, Grant } from "@/lib/access/roles";

export type Actor = { personId: number; standing: Exclude<Access["standing"], "none">; grants: Grant[] };

// Every position the person has held, so leaders keep seeing their office's history.
export type PersonScope = { personId: number; positions: { officeId: number; function: string | null }[] };

export type Check =
  | { action: "person.read"; person: PersonScope }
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

export function hasDirectory(actor: Actor): boolean {
  const scope = directoryScope(actor);
  return scope === "all" || scope.length > 0;
}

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

export function can(actor: Actor, check: Check): boolean {
  switch (check.action) {
    case "person.read":
      return canReadPerson(actor, check.person);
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
