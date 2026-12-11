import { describe, expect, it } from "vitest";

import { type AccessPosition, type AccessRule, resolveAccess } from "@/lib/access/roles";

const now = new Date("2026-12-11T10:00:00Z");
const LAU = 1001;
const MC = 182;

function position(overrides: Partial<AccessPosition> = {}): AccessPosition {
  return {
    officeId: LAU,
    officeKind: "LC",
    title: "Team Member",
    roleName: "TM",
    function: "Talent Management",
    status: "active",
    startsOn: new Date("2026-08-01"),
    endsOn: new Date("2027-07-31"),
    ...overrides,
  };
}

function rule(overrides: Partial<AccessRule>): AccessRule {
  return { roleName: null, titleContains: null, officeKind: null, tier: "MEMBER", scopeFunction: null, active: true, ...overrides };
}

const rules: AccessRule[] = [
  rule({ roleName: "MCP", officeKind: "MC", tier: "MCVP", scopeFunction: "Presidency" }),
  rule({ roleName: "MCVP", officeKind: "MC", tier: "MCVP" }),
  rule({ roleName: "LCP", officeKind: "LC", tier: "LCP" }),
  rule({ roleName: "LCVP", officeKind: "LC", tier: "LCVP" }),
  rule({ roleName: "TL", tier: "TEAM_LEADER" }),
];

describe("resolveAccess", () => {
  it("gives a team member a member grant for their LC", () => {
    expect(resolveAccess([position()], rules, now)).toEqual({
      standing: "current",
      grants: [{ tier: "MEMBER", officeId: LAU, function: "Talent Management" }],
    });
  });

  it("scopes an LCVP to their LC and function", () => {
    const access = resolveAccess([position({ roleName: "lcvp ", title: "LCVP Talent Management" })], rules, now);
    expect(access.grants).toContainEqual({ tier: "LCVP", officeId: LAU, function: "Talent Management" });
  });

  it("gives an MCVP MXP the MC tier with their function", () => {
    const access = resolveAccess(
      [position({ officeId: MC, officeKind: "MC", roleName: "MCVP", title: "MCVP Member Experience", function: "Member Experience" })],
      rules,
      now,
    );
    expect(access.grants).toContainEqual({ tier: "MCVP", officeId: MC, function: "Member Experience" });
  });

  it("lets a rule set the function, as for the MCP", () => {
    const access = resolveAccess([position({ officeId: MC, officeKind: "MC", roleName: "MCP", function: null })], rules, now);
    expect(access.grants).toContainEqual({ tier: "MCVP", officeId: MC, function: "Presidency" });
  });

  it("keeps grants from every active position", () => {
    const access = resolveAccess(
      [position({ roleName: "LCP" }), position({ officeId: MC, officeKind: "MC", roleName: "TL", function: "Marketing" })],
      rules,
      now,
    );
    expect(access.grants.map((g) => g.tier).sort()).toEqual(["LCP", "MEMBER", "MEMBER", "TEAM_LEADER"]);
  });

  it("matches title rules case-insensitively", () => {
    const access = resolveAccess([position({ title: "Data Protection Officer" })], [rule({ titleContains: "data protection", tier: "DPO" })], now);
    expect(access.grants).toContainEqual({ tier: "DPO", officeId: LAU, function: "Talent Management" });
  });

  it.each([
    ["MCM IM", true],
    ["mcm im & business development", true],
    ["MCM Impact", false],
    ["LCM IM", false],
  ])("matches a title rule only on whole words: %s", (title, granted) => {
    const access = resolveAccess([position({ officeId: MC, officeKind: "MC", title })], [rule({ titleContains: "MCM IM", tier: "PLATFORM_ADMIN" })], now);
    expect(access.grants.some((g) => g.tier === "PLATFORM_ADMIN")).toBe(granted);
  });

  it("gives nothing beyond member for an unknown role", () => {
    expect(resolveAccess([position({ roleName: "XYZ", title: "Something New" })], rules, now).grants).toHaveLength(1);
  });

  it.each([
    ["an inactive rule", rule({ roleName: "TM", tier: "MCVP", active: false })],
    ["a rule with no role or title", rule({ tier: "PLATFORM_ADMIN" })],
    ["a rule for the other office level", rule({ roleName: "TM", officeKind: "MC", tier: "MCVP" })],
  ])("ignores %s", (_name, r) => {
    expect(resolveAccess([position()], [r], now).grants).toEqual([{ tier: "MEMBER", officeId: LAU, function: "Talent Management" }]);
  });

  it("treats a position still marked active after its end date as ended", () => {
    expect(resolveAccess([position({ endsOn: new Date("2026-12-10") })], rules, now)).toEqual({ standing: "alumni", grants: [] });
  });

  it("keeps access through the last day", () => {
    expect(resolveAccess([position({ endsOn: new Date("2026-12-11") })], rules, now).standing).toBe("current");
  });

  it("makes someone with only finished positions alumni", () => {
    expect(resolveAccess([position({ status: "completed" })], rules, now).standing).toBe("alumni");
  });

  it("gives no access before a first position starts, or with no positions", () => {
    expect(resolveAccess([position({ startsOn: new Date("2027-01-01") })], rules, now).standing).toBe("none");
    expect(resolveAccess([], rules, now)).toEqual({ standing: "none", grants: [] });
  });
});
