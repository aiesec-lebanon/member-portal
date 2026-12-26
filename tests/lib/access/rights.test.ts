import { describe, expect, it } from "vitest";

import { type Actor, can } from "@/lib/access/policy";
import { heldRoles, resolveRights, type RightRow } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";

const MC = 182;
const LAU = 1001;
const AUB = 1002;
const g = (tier: Grant["tier"], officeId: number, fn: string | null = null): Grant => ({ tier, officeId, function: fn });

// The defaults the migration seeds.
const DEFAULTS: RightRow[] = Object.entries({
  mcp: "admin see move interview setup rounds",
  mcvp_mxp: "admin see move interview setup rounds",
  mcvp_other: "interview",
  mcm_im: "admin",
  lcp: "see move interview setup",
  lcvp_mxp: "see move interview setup",
  lcvp_other: "interview",
  tl_mxp: "see move interview",
  tl_other: "interview",
  member_mxp: "see interview",
}).flatMap(([role, rights]) => rights.split(" ").map((right) => ({ role, right })));

const withRights = (grants: Grant[], matrix = DEFAULTS): Actor => ({ personId: 1, standing: "current", grants, rights: resolveRights(grants, matrix) });

describe("heldRoles", () => {
  it("names each committee's highest role, with MXP told apart by function", () => {
    expect(heldRoles([g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience")])).toEqual([{ role: "lcvp_mxp", officeId: LAU }]);
    expect(heldRoles([g("MEMBER", LAU, "Talent Management"), g("TEAM_LEADER", LAU, "Talent Management")])).toEqual([{ role: "tl_mxp", officeId: LAU }]);
    expect(heldRoles([g("MEMBER", AUB, "Marketing")])).toEqual([{ role: "member_other", officeId: AUB }]);
  });

  it("tells the MCP, the MCVP MXP and the MCM IM apart", () => {
    expect(heldRoles([g("MEMBER", MC, "Presidency"), g("MCVP", MC, "Presidency")])).toEqual([{ role: "mcp", officeId: MC }]);
    expect(heldRoles([g("MCVP", MC, "Member Experience")])).toEqual([{ role: "mcvp_mxp", officeId: MC }]);
    expect(heldRoles([g("MEMBER", MC, "Information Management"), g("PLATFORM_ADMIN", MC), g("DPO", MC)])).toEqual([{ role: "mcm_im", officeId: MC }]);
    expect(heldRoles([g("MEMBER", MC, "Finance")])).toEqual([{ role: "mc_member", officeId: MC }]);
  });

  it("treats the IM as one role, whether MCVP or MCM, with or without the admin title", () => {
    expect(heldRoles([g("MEMBER", MC, "Information Management"), g("MCVP", MC, "Information Management")])).toEqual([{ role: "mcm_im", officeId: MC }]);
    expect(heldRoles([g("MCVP", MC, "Information Management"), g("PLATFORM_ADMIN", MC), g("DPO", MC)])).toEqual([{ role: "mcm_im", officeId: MC }]);
  });

  it("keeps roles in different committees apart", () => {
    expect(heldRoles([g("LCP", LAU), g("MEMBER", MC, "Finance")])).toEqual([
      { role: "lcp", officeId: LAU },
      { role: "mc_member", officeId: MC },
    ]);
  });
});

describe("recruitment rights", () => {
  it("gives the MCVP MXP every LC and the rounds", () => {
    const mcvp = withRights([g("MCVP", MC, "Member Experience")]);
    expect(can(mcvp, { action: "recruit.see", officeId: AUB })).toBe(true);
    expect(can(mcvp, { action: "recruit.see", officeId: null })).toBe(true);
    expect(can(mcvp, { action: "recruit.rounds" })).toBe(true);
    expect(can(mcvp, { action: "access.edit" })).toBe(true);
  });

  it("keeps an LCVP MXP to their own LC, without rounds or admin", () => {
    const lcvp = withRights([g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience")]);
    expect(can(lcvp, { action: "recruit.move", officeId: LAU })).toBe(true);
    expect(can(lcvp, { action: "recruit.move", officeId: AUB })).toBe(false);
    expect(can(lcvp, { action: "recruit.see", officeId: null })).toBe(false);
    expect(can(lcvp, { action: "recruit.rounds" })).toBe(false);
    expect(can(lcvp, { action: "content.edit" })).toBe(false);
  });

  it("lets other LCVPs interview but not see the list", () => {
    const lcvp = withRights([g("LCVP", LAU, "Marketing")]);
    expect(can(lcvp, { action: "recruit.interview", officeId: LAU })).toBe(true);
    expect(can(lcvp, { action: "recruit.see", officeId: LAU })).toBe(false);
  });

  it("follows the Access page: a right taken from LCVPs isn't given back by their member row", () => {
    const matrix = DEFAULTS.filter((r) => !(r.role === "lcvp_mxp" && r.right === "see"));
    const lcvp = withRights([g("MEMBER", LAU, "Member Experience"), g("LCVP", LAU, "Member Experience")], matrix);
    expect(can(lcvp, { action: "recruit.see", officeId: LAU })).toBe(false);
  });

  it("always keeps the IM an admin, whatever the Access page says", () => {
    const im = withRights([g("MEMBER", MC, "Information Management"), g("PLATFORM_ADMIN", MC)], []);
    expect(im.rights?.admin).toBe(true);
    expect(can(im, { action: "recruit.see", officeId: LAU })).toBe(false);
  });

  it("gives nothing without rights, and nothing to alumni", () => {
    expect(can({ personId: 1, standing: "current", grants: [g("LCVP", LAU, "Member Experience")] }, { action: "recruit.see", officeId: LAU })).toBe(false);
    const alum: Actor = { ...withRights([g("MCVP", MC, "Member Experience")]), standing: "alumni" };
    expect(can(alum, { action: "recruit.see", officeId: LAU })).toBe(false);
  });

  it("needs a committee for setup", () => {
    const mcvp = withRights([g("MCVP", MC, "Member Experience")]);
    expect(can(mcvp, { action: "recruit.setup", officeId: LAU })).toBe(true);
    expect(can(mcvp, { action: "recruit.setup", officeId: null })).toBe(false);
  });
});

describe("events rights", () => {
  const EVENTS: RightRow[] = Object.entries({
    mcp: "events event_attendance",
    mcvp_mxp: "events event_attendance",
    mcvp_other: "events",
    lcp: "events event_attendance",
    lcvp_mxp: "events event_attendance",
    lcvp_other: "events",
  }).flatMap(([role, rights]) => rights.split(" ").map((right) => ({ role, right })));

  it("lets an LCVP MXP mark their LC's events and MC events, not another LC's", () => {
    const lcvp = withRights([g("MEMBER", AUB, "Member Experience"), g("LCVP", AUB, "Member Experience")], EVENTS);
    expect(can(lcvp, { action: "event.mark", officeId: AUB })).toBe(true);
    expect(can(lcvp, { action: "event.mark", officeId: MC })).toBe(true);
    expect(can(lcvp, { action: "event.mark", officeId: LAU })).toBe(false);
    expect(can(lcvp, { action: "event.create", officeId: MC })).toBe(false);
  });

  it("lets other LCVPs create events but not mark them", () => {
    const lcvp = withRights([g("MEMBER", LAU, "Marketing"), g("LCVP", LAU, "Marketing")], EVENTS);
    expect(can(lcvp, { action: "event.create", officeId: LAU })).toBe(true);
    expect(can(lcvp, { action: "event.mark", officeId: LAU })).toBe(false);
    expect(can(lcvp, { action: "event.mark", officeId: MC })).toBe(false);
  });

  it("gives the MCVP MXP every committee", () => {
    const mcvp = withRights([g("MCVP", MC, "Member Experience")], EVENTS);
    expect(can(mcvp, { action: "event.mark", officeId: LAU })).toBe(true);
    expect(can(mcvp, { action: "event.create", officeId: MC })).toBe(true);
  });
});
