import type { RoleKey } from "@/lib/access/rights";

// A guide covers one or two roles from the Access page; tags name what only one of them gets.
export type GuideRole = {
  slug: string;
  name: string;
  side: "MC" | "LC";
  blurb: string;
  roles: { key: RoleKey; label: string }[];
};

export const GUIDE_ROLES: GuideRole[] = [
  { slug: "mcp", name: "MCP", side: "MC", blurb: "Leads AIESEC in Lebanon: every committee's people, recruitment and results.", roles: [{ key: "mcp", label: "MCP" }] },
  {
    slug: "mcvp-mxp",
    name: "MCVP MXP",
    side: "MC",
    blurb: "Looks after the member experience in every LC, from recruitment to handover.",
    roles: [{ key: "mcvp_mxp", label: "MCVP MXP" }],
  },
  {
    slug: "mcm-im",
    name: "MCM IM",
    side: "MC",
    blurb: "Runs the portal: who can do what, the member sync, the public site and privacy requests.",
    roles: [{ key: "mcm_im", label: "MCM IM" }],
  },
  {
    slug: "mc",
    name: "Other MCVPs and MC members",
    side: "MC",
    blurb: "Run a function for all of AIESEC in Lebanon, with its meetings, events and reports.",
    roles: [
      { key: "mcvp_other", label: "MCVPs" },
      { key: "mc_member", label: "MC members" },
    ],
  },
  { slug: "lcp", name: "LCP", side: "LC", blurb: "Leads an LC: its people, recruitment, onboarding and results.", roles: [{ key: "lcp", label: "LCP" }] },
  {
    slug: "lcvp-mxp",
    name: "LCVP MXP",
    side: "LC",
    blurb: "Looks after an LC's members, from their first week to their handover.",
    roles: [{ key: "lcvp_mxp", label: "LCVP MXP" }],
  },
  { slug: "lcvp", name: "Other LCVPs", side: "LC", blurb: "Lead a function in an LC, with its meetings, events, hours and reviews.", roles: [{ key: "lcvp_other", label: "LCVPs" }] },
  {
    slug: "team-leaders",
    name: "Team leaders",
    side: "LC",
    blurb: "Lead a team in an LC: its meetings, hours and announcements.",
    roles: [
      { key: "tl_other", label: "Team leaders" },
      { key: "tl_mxp", label: "MXP team leaders" },
    ],
  },
  {
    slug: "members",
    name: "Team members",
    side: "LC",
    blurb: "Everything a member needs: meetings, events, hours, growth and partner offers.",
    roles: [
      { key: "member_other", label: "Members" },
      { key: "member_mxp", label: "MXP members" },
    ],
  },
];

export const guideRole = (slug: string) => GUIDE_ROLES.find((g) => g.slug === slug);
