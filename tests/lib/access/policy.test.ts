import { describe, expect, it } from "vitest";

import {
  type Actor,
  authorize,
  can,
  directoryScope,
  Forbidden,
  hasBenefits,
  hasDirectory,
  isDirectoryLeader,
  memberOffices,
  type PersonScope,
} from "@/lib/access/policy";
import type { Grant } from "@/lib/access/roles";

const MC = 182;
const LAU = 1001;
const AUB = 1002;

function actor(...grants: Grant[]): Actor {
  return { personId: 1, standing: grants.length ? "current" : "alumni", grants };
}

const member = (officeId = LAU, fn: string | null = "Marketing"): Grant => ({ tier: "MEMBER", officeId, function: fn });
const grant = (tier: Grant["tier"], officeId: number, fn: string | null = null): Grant => ({ tier, officeId, function: fn });

const lauMarketer: PersonScope = { personId: 2, positions: [{ officeId: LAU, function: "Marketing" }] };
const lauRecruiter: PersonScope = { personId: 3, positions: [{ officeId: LAU, function: "Talent Management" }] };
const aubMember: PersonScope = { personId: 4, positions: [{ officeId: AUB, function: "Marketing" }] };
const read = (person: PersonScope) => ({ action: "person.read" as const, person });

describe("person.read", () => {
  it("always lets people read their own record, alumni included", () => {
    expect(can(actor(), read({ personId: 1, positions: [] }))).toBe(true);
  });

  it("stops members and team leaders from reading others", () => {
    expect(can(actor(member(), grant("TEAM_LEADER", LAU, "Marketing")), read(lauMarketer))).toBe(false);
  });

  it("lets an LCVP TM read everyone in their LC only", () => {
    const lcvpTm = actor(member(LAU, "Talent Management"), grant("LCVP", LAU, "Talent Management"));
    expect(can(lcvpTm, read(lauMarketer))).toBe(true);
    expect(can(lcvpTm, read(aubMember))).toBe(false);
  });

  it("limits another LCVP to their own function in their LC", () => {
    const lcvpMkt = actor(grant("LCVP", LAU, "Marketing"));
    expect(can(lcvpMkt, read(lauMarketer))).toBe(true);
    expect(can(lcvpMkt, read(lauRecruiter))).toBe(false);
    expect(can(lcvpMkt, read(aubMember))).toBe(false);
  });

  it("does not match an LCVP with no function to people with none", () => {
    expect(can(actor(grant("LCVP", LAU, null)), read({ personId: 5, positions: [{ officeId: LAU, function: null }] }))).toBe(false);
  });

  it("lets an LCP read anyone who has held a position in their LC", () => {
    expect(can(actor(grant("LCP", LAU)), read(lauRecruiter))).toBe(true);
    expect(can(actor(grant("LCP", LAU)), read(aubMember))).toBe(false);
  });

  it("gives national people data to MCVP MXP and the MCP, not other MCVPs", () => {
    expect(can(actor(grant("MCVP", MC, "Member Experience")), read(aubMember))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Presidency")), read(aubMember))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Finance")), read(aubMember))).toBe(false);
  });

  it("lets other MCVPs open their MC team, team leaders and their teams included", () => {
    const mcFinance: PersonScope = { personId: 5, positions: [{ officeId: MC, function: "Finance" }] };
    const mcMarketer: PersonScope = { personId: 6, positions: [{ officeId: MC, function: "Marketing" }] };
    const lauFinance: PersonScope = { personId: 7, positions: [{ officeId: LAU, function: "Finance" }] };
    expect(can(actor(grant("MCVP", MC, "Finance")), read(mcFinance))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Finance")), read(mcMarketer))).toBe(false);
    expect(can(actor(grant("MCVP", MC, "Finance")), read(lauFinance))).toBe(false);
    expect(can(actor(grant("MCVP", MC, "Finance")), { action: "person.signin", person: mcFinance })).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Finance")), { action: "person.private", person: mcFinance })).toBe(false);
  });

  it("gives platform admins and the DPO no people data", () => {
    expect(can(actor(grant("PLATFORM_ADMIN", MC), grant("DPO", MC)), read(lauMarketer))).toBe(false);
  });
});

describe("person.private", () => {
  const priv = (person: PersonScope) => ({ action: "person.private" as const, person });

  it("lets people see their own emergency contact and sign-ins", () => {
    expect(can(actor(member()), priv({ personId: 1, positions: [] }))).toBe(true);
  });

  it("is for presidents and people leads, not the LCVP of the person's function", () => {
    expect(can(actor(grant("LCP", LAU)), priv(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Talent Management")), priv(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Member Experience")), priv(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Marketing")), priv(lauMarketer))).toBe(false);
    expect(can(actor(grant("LCVP", AUB, "Talent Management")), priv(lauMarketer))).toBe(false);
    expect(can(actor(grant("MCVP", MC, "Member Experience")), priv(aubMember))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Presidency")), priv(aubMember))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Finance")), priv(aubMember))).toBe(false);
    expect(can(actor(member(), grant("TEAM_LEADER", LAU, "Marketing")), priv(lauMarketer))).toBe(false);
  });
});

describe("person.signin", () => {
  const signin = (person: PersonScope) => ({ action: "person.signin" as const, person });

  it("is for presidents and VPs who can open the record", () => {
    expect(can(actor(grant("LCP", LAU)), signin(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Marketing")), signin(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Member Experience")), signin(lauMarketer))).toBe(true);
    expect(can(actor(grant("LCVP", LAU, "Finance")), signin(lauMarketer))).toBe(false);
    expect(can(actor(grant("LCVP", AUB, "Marketing")), signin(lauMarketer))).toBe(false);
    expect(can(actor(grant("MCVP", MC, "Presidency")), signin(aubMember))).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Member Experience")), signin(aubMember))).toBe(true);
    expect(can(actor(member(), grant("TEAM_LEADER", LAU, "Marketing")), signin(lauMarketer))).toBe(false);
  });
});

describe("admin actions", () => {
  const admin = actor(grant("PLATFORM_ADMIN", MC));
  const dpo = actor(grant("DPO", MC));
  const mcp = actor(grant("MCVP", MC, "Presidency"));

  it.each([
    ["content.edit", [true, false, false]],
    ["access.edit", [true, false, false]],
    ["platform.manage", [true, false, false]],
    ["audit.read", [true, true, false]],
    ["privacy.manage", [true, true, false]],
  ] as const)("%s", (action, expected) => {
    expect([admin, dpo, mcp].map((a) => can(a, { action }))).toEqual(expected);
  });

  it("throws Forbidden when denied", () => {
    expect(() => authorize(mcp, { action: "content.edit" })).toThrow(Forbidden);
    expect(() => authorize(admin, { action: "content.edit" })).not.toThrow();
  });
});

describe("benefits", () => {
  it("lets anyone with a current MC position manage offers, and no one else", () => {
    expect(can(actor(member(MC, "Information Management")), { action: "benefits.manage" })).toBe(true);
    expect(can(actor(grant("MCVP", MC, "Finance")), { action: "benefits.manage" })).toBe(true);
    expect(can(actor(grant("LCP", LAU)), { action: "benefits.manage" })).toBe(false);
    expect(can(actor(), { action: "benefits.manage" })).toBe(false);
  });

  it("shows offers to current members only", () => {
    expect(hasBenefits(actor(member()))).toBe(true);
    expect(hasBenefits(actor())).toBe(false);
  });
});

describe("directoryScope", () => {
  it("is national for any MCVP, the LC for LC leaders, and empty otherwise", () => {
    expect(directoryScope(actor(grant("MCVP", MC, "Finance")))).toBe("all");
    expect(directoryScope(actor(grant("LCVP", LAU, "Marketing"), grant("LCP", AUB), member()))).toEqual([LAU, AUB]);
    expect(directoryScope(actor(member(), grant("TEAM_LEADER", LAU)))).toEqual([]);
  });

  it("makes leaders of those with a scope", () => {
    expect(isDirectoryLeader(actor(grant("MCVP", MC, "Finance")))).toBe(true);
    expect(isDirectoryLeader(actor(grant("LCP", AUB)))).toBe(true);
    expect(isDirectoryLeader(actor(member(), grant("TEAM_LEADER", LAU)))).toBe(false);
  });

  it("shows other current members their own committees and the MC", () => {
    expect(memberOffices(actor(member(), grant("TEAM_LEADER", LAU)))).toEqual([LAU, MC]);
    expect(memberOffices(actor(member(MC, "Information Management")))).toEqual([MC]);
    expect(hasDirectory(actor(member()))).toBe(true);
    expect(memberOffices(actor())).toEqual([]);
    expect(hasDirectory(actor())).toBe(false);
  });
});
