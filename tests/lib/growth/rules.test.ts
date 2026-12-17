import { describe, expect, it } from "vitest";

import { type Actor, can } from "@/lib/access/policy";
import { resolveRights, type RightRow } from "@/lib/access/rights";
import type { Grant } from "@/lib/access/roles";
import { goalSchema, learningSchema, reviewPartSchema } from "@/lib/growth/inputs";
import { leads, nextTerm, notAbove, topGrant } from "@/lib/growth/rules";

const MC = 182;
const AUB = 1002;
const g = (tier: Grant["tier"], officeId: number, fn: string | null = null): Grant => ({ tier, officeId, function: fn });
const MATRIX: RightRow[] = ["mcp", "mcvp_mxp", "lcp", "lcvp_mxp"].flatMap((role) => [{ role, right: "review" }, { role, right: "talent" }]);
const actor = (grants: Grant[]): Actor => ({ personId: 1, standing: "current", grants, rights: resolveRights(grants, MATRIX) });
const reviews = (grants: Grant[], person: Grant) => can(actor(grants), { action: "review.write", person });

const member = g("MEMBER", AUB, "Marketing");
const tl = g("TEAM_LEADER", AUB, "Marketing");
const lcvpMarketing = g("LCVP", AUB, "Marketing");
const lcvpMxp = g("LCVP", AUB, "Member Experience");
const lcp = g("LCP", AUB, "Presidency");

describe("who reviews whom", () => {
  it("lets leaders above them in the same function review", () => {
    expect(leads([tl], member)).toBe(true);
    expect(leads([lcvpMarketing], tl)).toBe(true);
    expect(leads([g("TEAM_LEADER", AUB, "Finance")], member)).toBe(false);
    expect(leads([tl], g("TEAM_LEADER", AUB, "Marketing"))).toBe(false);
  });

  it("lets the LCP and MCP review their whole committee", () => {
    expect(leads([lcp], lcvpMxp)).toBe(true);
    expect(leads([g("MCVP", MC, "Presidency")], g("MCVP", MC, "Finance"))).toBe(true);
    expect(leads([g("MCVP", MC, "Finance")], g("MCVP", MC, "Presidency"))).toBe(false);
    expect(leads([lcp], g("MEMBER", 1001, "Marketing"))).toBe(false);
  });

  it("lets Review people holders review anyone not above them", () => {
    expect(reviews([lcvpMxp], member)).toBe(true);
    expect(reviews([lcvpMxp], lcvpMarketing)).toBe(true);
    expect(reviews([lcvpMxp], lcp)).toBe(false);
    expect(reviews([g("MCVP", MC, "Member Experience")], lcp)).toBe(true);
    expect(notAbove([g("MCVP", MC, "Member Experience")], g("MCVP", MC, "Presidency"))).toBe(false);
  });

  it("gives nothing to members or alumni", () => {
    expect(reviews([g("MEMBER", AUB, "Marketing")], member)).toBe(false);
    expect(can({ ...actor([tl]), standing: "alumni" }, { action: "review.write", person: member })).toBe(false);
  });

  it("picks the highest role", () => {
    expect(topGrant([member, tl])).toEqual(tl);
    expect(topGrant([])).toBeNull();
  });
});

describe("nextTerm", () => {
  it("rolls the two years on", () => {
    expect(nextTerm("26.27")).toBe("27.28");
    expect(nextTerm("99.00")).toBe("00.01");
  });
});

describe("inputs", () => {
  it("keeps a goal's due date inside the term", () => {
    const schema = goalSchema("2026-07-01", "2027-07-01");
    expect(schema.safeParse({ title: "Run 2 info sessions", dueOn: "2027-08-01" }).success).toBe(false);
    const ok = schema.parse({ title: "Run 2 info sessions", dueOn: "2026-10-01", measure: "" });
    expect(ok).toMatchObject({ status: "NOT_STARTED", measure: null, dueOn: new Date("2026-10-01") });
  });

  it("drops next steps from a member's own part", () => {
    const part = { wentWell: "Info sessions", workOn: "Saying no", nextSteps: "Lead a team", activatingLeadership: "STRENGTH", demonstratingIntegrity: "GROWING", enjoyingParticipation: "FOCUS", livingDiversity: "GROWING", strivingForExcellence: "STRENGTH", actingSustainably: "GROWING" };
    expect(reviewPartSchema(false).parse(part).nextSteps).toBeNull();
    expect(reviewPartSchema(true).parse(part).nextSteps).toBe("Lead a team");
    expect(reviewPartSchema(true).safeParse({ ...part, actingSustainably: "" }).success).toBe(false);
  });

  it("records learning only after it happened", () => {
    const schema = learningSchema("2026-12-12");
    expect(schema.safeParse({ kind: "CONFERENCE", title: "NatCo", on: "2026-12-13" }).success).toBe(false);
    expect(schema.parse({ kind: "CONFERENCE", title: "NatCo", on: "2026-12-01", link: "" }).link).toBeNull();
  });
});
