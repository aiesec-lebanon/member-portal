import type { Right, RightRow, RoleKey } from "@/lib/access/rights";

const LEAD: Right[] = ["see", "move", "interview", "setup", "onboard", "onboard_setup", "meet", "attendance", "events", "event_attendance", "announce", "checkin", "review", "talent", "reports", "policies", "cases"];
const VP: Right[] = ["interview", "meet", "events", "announce", "reports"];

// The rights the migrations give each role before anyone edits the Access page.
export const DEFAULT_RIGHTS: Record<RoleKey, Right[]> = {
  mcp: ["admin", "rounds", "targets", ...LEAD],
  mcvp_mxp: ["admin", "rounds", "targets", ...LEAD],
  mcvp_other: VP,
  mcm_im: ["admin", ...VP],
  mc_member: [],
  lcp: ["targets", ...LEAD],
  lcvp_mxp: LEAD,
  lcvp_other: VP,
  tl_mxp: ["see", "move", "interview", "onboard", "meet", "attendance", "announce", "checkin"],
  tl_other: ["interview", "meet", "announce"],
  member_mxp: ["see", "interview", "onboard"],
  member_other: [],
};

export const defaultRightRows = (): RightRow[] =>
  Object.entries(DEFAULT_RIGHTS).flatMap(([role, rights]) => rights.map((right) => ({ role, right })));
