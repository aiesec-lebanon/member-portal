import type { Grant } from "@/lib/access/roles";
import type { PolicyAudience } from "@/lib/compliance/values";
import { rank } from "@/lib/growth/rules";

// Current roles only: alumni accept nothing.
export function mustAccept(audience: PolicyAudience, grants: Grant[]): boolean {
  if (!grants.length) return false;
  return audience === "ALL" || grants.some((g) => rank(g) >= 1);
}

export const hasAccepted = (policy: { version: number }, versions: number[]) => versions.includes(policy.version);

// A concern goes to an LC the person has been in, or to the MC alone.
export function concernOffices(officeIds: number[], mcId: number): number[] {
  return [...new Set(officeIds.filter((id) => id !== mcId)), mcId];
}
