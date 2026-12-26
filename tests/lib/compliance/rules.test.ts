import { describe, expect, it } from "vitest";

import type { Grant } from "@/lib/access/roles";
import { closeCaseSchema, concernSchema, policySchema } from "@/lib/compliance/inputs";
import { concernOffices, hasAccepted, mustAccept } from "@/lib/compliance/rules";

const grant = (tier: Grant["tier"], fn: string | null = null, officeId = 1001): Grant => ({ tier, officeId, function: fn });

describe("mustAccept", () => {
  it("asks every current member for an all-member policy", () => {
    expect(mustAccept("ALL", [grant("MEMBER")])).toBe(true);
    expect(mustAccept("ALL", [])).toBe(false);
  });
  it("asks only team leaders and above for a leaders' policy", () => {
    expect(mustAccept("LEADERS", [grant("MEMBER")])).toBe(false);
    expect(mustAccept("LEADERS", [grant("MEMBER"), grant("TEAM_LEADER", "Marketing")])).toBe(true);
    expect(mustAccept("LEADERS", [grant("MCVP", "Presidency", 182)])).toBe(true);
  });
});

describe("hasAccepted", () => {
  it("needs the current version", () => {
    expect(hasAccepted({ version: 2 }, [1])).toBe(false);
    expect(hasAccepted({ version: 2 }, [1, 2])).toBe(true);
  });
});

describe("concernOffices", () => {
  it("lists each LC once and the MC last", () => {
    expect(concernOffices([1002, 182, 1002, 1001], 182)).toEqual([1002, 1001, 182]);
    expect(concernOffices([], 182)).toEqual([182]);
  });
});

describe("concernSchema", () => {
  const schema = concernSchema("2026-12-12", [1001, 182]);
  const base = { kind: "CONDUCT", what: "They shouted at a newcomer.", officeId: "1001" };
  it("accepts a named concern with blanks as null", () => {
    expect(schema.parse({ ...base, happenedOn: "", involved: " " })).toEqual({ kind: "CONDUCT", what: "They shouted at a newcomer.", happenedOn: null, involved: null, officeId: 1001, anonymous: false });
  });
  it("reads the anonymous box", () => {
    expect(schema.parse({ ...base, anonymous: "on" }).anonymous).toBe(true);
  });
  it("refuses a future day and a committee they can't send to", () => {
    const result = schema.safeParse({ ...base, happenedOn: "2026-12-13", officeId: "1002" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0]).sort()).toEqual(["happenedOn", "officeId"]);
  });
});

describe("policy and closing schemas", () => {
  it("needs https links and a known audience", () => {
    expect(policySchema.safeParse({ title: "Code of conduct", body: "Be kind.", link: "http://x.org", audience: "ALL" }).success).toBe(false);
    expect(policySchema.safeParse({ title: "Code of conduct", body: "Be kind.", audience: "TEAM" }).success).toBe(false);
    expect(policySchema.parse({ title: "Code of conduct", body: "Be kind.", link: "", audience: "LEADERS", again: "on" })).toEqual({ title: "Code of conduct", body: "Be kind.", link: null, audience: "LEADERS", again: true });
  });
  it("needs an outcome and a summary to close", () => {
    expect(closeCaseSchema.safeParse({ outcome: "WARNING", summary: "" }).success).toBe(false);
    expect(closeCaseSchema.safeParse({ outcome: "WARNING", summary: "Talked it through." }).success).toBe(true);
  });
});
