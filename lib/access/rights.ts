import { MC_OFFICE_ID } from "@/lib/access/offices";
import type { Grant } from "@/lib/access/roles";
import type { Tier } from "@/lib/generated/prisma/enums";

export const RIGHTS = [
  { key: "admin", label: "Admin", area: "" },
  { key: "see", label: "See applicants", area: "Recruitment" },
  { key: "move", label: "Move and decide", area: "Recruitment" },
  { key: "interview", label: "Interview", area: "Recruitment" },
  { key: "setup", label: "Set up steps and emails", area: "Recruitment" },
  { key: "rounds", label: "Rounds", area: "Recruitment" },
  { key: "onboard", label: "Newcomers and leavers", area: "Onboarding" },
  { key: "onboard_setup", label: "Set up checklists", area: "Onboarding" },
  { key: "meet", label: "Run meetings", area: "Meetings" },
  { key: "attendance", label: "See attendance and hours", area: "Meetings" },
  { key: "events", label: "Create events", area: "Events" },
  { key: "event_attendance", label: "Mark who took part", area: "Events" },
  { key: "announce", label: "Post announcements", area: "Engagement" },
  { key: "checkin", label: "Check in with members", area: "Engagement" },
  { key: "review", label: "Review people", area: "Growth" },
  { key: "talent", label: "See next-term plans", area: "Growth" },
  { key: "reports", label: "See reports", area: "Reports" },
  { key: "targets", label: "Set targets", area: "Reports" },
  { key: "policies", label: "See who accepted policies", area: "Compliance" },
  { key: "cases", label: "Handle cases", area: "Compliance" },
] as const;

// Neighbouring rights of one area, for the Access page's header.
export const AREAS = RIGHTS.reduce<{ label: string; span: number }[]>((areas, r) => {
  const last = areas.at(-1);
  if (last && last.label === r.area) last.span += 1;
  else areas.push({ label: r.area, span: 1 });
  return areas;
}, []);
export type Right = (typeof RIGHTS)[number]["key"];

// Admin and rounds are national, so only MC roles can hold them.
export const NATIONAL_RIGHTS: ReadonlySet<Right> = new Set(["admin", "rounds"]);

export const ROLES = [
  { key: "mcp", label: "MCP", national: true },
  { key: "mcvp_mxp", label: "MCVP or MCM MXP", national: true },
  { key: "mcvp_other", label: "Other MCVPs and MCMs", national: true },
  { key: "mcm_im", label: "MCVP or MCM IM", national: true },
  { key: "mc_member", label: "Other MC members", national: true },
  { key: "lcp", label: "LCP", national: false },
  { key: "lcvp_mxp", label: "LCVP MXP", national: false },
  { key: "lcvp_other", label: "Other LCVPs", national: false },
  { key: "tl_mxp", label: "MXP team leaders", national: false },
  { key: "tl_other", label: "Other team leaders", national: false },
  { key: "member_mxp", label: "MXP team members", national: false },
  { key: "member_other", label: "Other members", national: false },
] as const;
export type RoleKey = (typeof ROLES)[number]["key"];

export type RightRow = { role: string; right: string };

// The IM keeps the Access page, so nobody can lock every admin out.
export const FIXED: RightRow = { role: "mcm_im", right: "admin" };

export function isRoleKey(value: string): value is RoleKey {
  return ROLES.some((r) => r.key === value);
}

export function isRight(value: string): value is Right {
  return RIGHTS.some((r) => r.key === value);
}

export const isNational = (role: RoleKey) => ROLES.find((r) => r.key === role)!.national;

// EXPA's older name for member experience is talent management.
const MXP_FUNCTIONS = new Set(["member experience", "talent management"]);
const norm = (value: string | null) => (value ?? "").trim().toLowerCase();
export const isMxp = (fn: string | null) => MXP_FUNCTIONS.has(norm(fn));
const isIm = (fn: string | null) => ["information management", "im"].includes(norm(fn));

const RANK: Partial<Record<Tier, number>> = { MEMBER: 0, TEAM_LEADER: 1, LCVP: 2, LCP: 3, MCVP: 4 };

function roleOf(grant: Grant): RoleKey {
  const mxp = isMxp(grant.function);
  if (grant.officeId === MC_OFFICE_ID) {
    if (grant.tier !== "MCVP") return "mc_member";
    if (norm(grant.function) === "presidency") return "mcp";
    if (isIm(grant.function)) return "mcm_im";
    return mxp ? "mcvp_mxp" : "mcvp_other";
  }
  if (grant.tier === "LCP") return "lcp";
  if (grant.tier === "LCVP") return mxp ? "lcvp_mxp" : "lcvp_other";
  if (grant.tier === "TEAM_LEADER") return mxp ? "tl_mxp" : "tl_other";
  return mxp ? "member_mxp" : "member_other";
}

export type HeldRole = { role: RoleKey; officeId: number };

// The highest role held in each committee, so unticking a right for LCVPs isn't undone by their member row.
export function heldRoles(grants: Grant[]): HeldRole[] {
  const held = new Map<string, HeldRole>();
  for (const officeId of new Set(grants.map((g) => g.officeId))) {
    const here = grants.filter((g) => g.officeId === officeId && RANK[g.tier] !== undefined);
    const top = Math.max(...here.map((g) => RANK[g.tier]!));
    const admin = officeId === MC_OFFICE_ID && grants.some((g) => g.officeId === officeId && g.tier === "PLATFORM_ADMIN");
    for (const g of here.filter((g) => RANK[g.tier] === top)) {
      const role = admin && roleOf(g) === "mc_member" ? "mcm_im" : roleOf(g);
      held.set(`${role}|${officeId}`, { role, officeId });
    }
  }
  return [...held.values()];
}

export type Scope = "all" | number[];
export type Rights = {
  admin: boolean;
  rounds: boolean;
  see: Scope;
  move: Scope;
  interview: Scope;
  setup: Scope;
  onboard: Scope;
  onboardSetup: Scope;
  meet: Scope;
  attendance: Scope;
  events: Scope;
  eventAttendance: Scope;
  announce: Scope;
  checkin: Scope;
  review: Scope;
  talent: Scope;
  reports: Scope;
  targets: Scope;
  policies: Scope;
  cases: Scope;
};

export const NO_RIGHTS: Rights = { admin: false, rounds: false, see: [], move: [], interview: [], setup: [], onboard: [], onboardSetup: [], meet: [], attendance: [], events: [], eventAttendance: [], announce: [], checkin: [], review: [], talent: [], reports: [], targets: [], policies: [], cases: [] };

export function resolveRights(grants: Grant[], matrix: RightRow[]): Rights {
  const held = heldRoles(grants);
  const granted = (role: RoleKey, right: Right) =>
    (role === FIXED.role && right === FIXED.right) || matrix.some((r) => r.role === role && r.right === right);
  const scope = (right: Right): Scope => {
    const holders = held.filter((h) => granted(h.role, right));
    if (holders.some((h) => isNational(h.role))) return "all";
    return [...new Set(holders.map((h) => h.officeId))];
  };
  const national = (right: Right) => held.some((h) => isNational(h.role) && granted(h.role, right));
  return {
    admin: national("admin"),
    rounds: national("rounds"),
    see: scope("see"),
    move: scope("move"),
    interview: scope("interview"),
    setup: scope("setup"),
    onboard: scope("onboard"),
    onboardSetup: scope("onboard_setup"),
    meet: scope("meet"),
    attendance: scope("attendance"),
    events: scope("events"),
    eventAttendance: scope("event_attendance"),
    announce: scope("announce"),
    checkin: scope("checkin"),
    review: scope("review"),
    talent: scope("talent"),
    reports: scope("reports"),
    targets: scope("targets"),
    policies: scope("policies"),
    cases: scope("cases"),
  };
}

export const inScope = (scope: Scope, officeId: number | null) => scope === "all" || (officeId !== null && scope.includes(officeId));

export const hasAny = (scope: Scope) => scope === "all" || scope.length > 0;

const MXP = "Member Experience";

// What a role looks like as grants, for View as on test copies. National roles sit in the MC.
export function grantsFor(role: RoleKey, officeId: number, fn: string | null): Grant[] {
  const at = isNational(role) ? MC_OFFICE_ID : officeId;
  const g = (tier: Tier, f: string | null): Grant => ({ tier, officeId: at, function: f });
  switch (role) {
    case "mcp":
      return [g("MEMBER", "Presidency"), g("MCVP", "Presidency")];
    case "mcvp_mxp":
      return [g("MEMBER", MXP), g("MCVP", MXP)];
    case "mcvp_other":
      return [g("MEMBER", fn), g("MCVP", fn)];
    case "mcm_im":
      return [g("MEMBER", "Information Management"), g("MCVP", "Information Management"), g("PLATFORM_ADMIN", null), g("DPO", null)];
    case "lcp":
      return [g("MEMBER", "Presidency"), g("LCP", "Presidency")];
    case "lcvp_mxp":
      return [g("MEMBER", MXP), g("LCVP", MXP)];
    case "lcvp_other":
      return [g("MEMBER", fn), g("LCVP", fn)];
    case "tl_mxp":
      return [g("MEMBER", MXP), g("TEAM_LEADER", MXP)];
    case "tl_other":
      return [g("MEMBER", fn), g("TEAM_LEADER", fn)];
    case "member_mxp":
      return [g("MEMBER", MXP)];
    default:
      return [g("MEMBER", fn)];
  }
}
