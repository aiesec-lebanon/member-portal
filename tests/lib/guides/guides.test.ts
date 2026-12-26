import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { type Guide, guideFor } from "@/lib/guides";
import { GUIDE_ROLES } from "@/lib/guides/roles";

const all = GUIDE_ROLES.map((r) => guideFor(r.slug)!);
const ids = (g: Guide) => g.areas.flatMap((a) => a.features.map((f) => f.id));
const feature = (slug: string, id: string) => guideFor(slug)!.areas.flatMap((a) => a.features).find((f) => f.id === id);

describe("role guides", () => {
  it("has one guide per role the user asked for, with unique links", () => {
    expect(GUIDE_ROLES.map((r) => r.name)).toEqual([
      "MCP",
      "MCVP MXP",
      "MCM IM",
      "Other MCVPs and MC members",
      "LCP",
      "LCVP MXP",
      "Other LCVPs",
      "Team leaders",
      "Team members",
    ]);
    expect(new Set(GUIDE_ROLES.map((r) => r.slug)).size).toBe(GUIDE_ROLES.length);
    expect(guideFor("nobody")).toBeUndefined();
  });

  it("gives members the everyday pages and nothing to lead", () => {
    const members = guideFor("members")!;
    expect(members.areas.map((a) => a.key)).toEqual(["day", "recruit"]);
    expect(ids(members)).toEqual(expect.arrayContaining(["home", "meetings", "hours", "growth", "concerns", "your-data"]));
    expect(feature("members", "recruitment")?.only).toBe("MXP members only");
    expect(feature("members", "meetings")?.only).toBeUndefined();
  });

  it("follows the default rights of each role", () => {
    expect(ids(guideFor("lcvp")!)).toEqual(expect.arrayContaining(["plan-meetings", "add-events", "announcements", "person", "reviews", "reports"]));
    expect(ids(guideFor("lcvp")!)).not.toEqual(expect.arrayContaining(["check-ins"]));
    expect(ids(guideFor("lcvp")!)).not.toContain("cases");
    expect(ids(guideFor("lcp")!)).toEqual(expect.arrayContaining(["targets", "cases", "check-ins", "onboarding", "recruitment-setup"]));
    expect(ids(guideFor("lcvp-mxp")!)).not.toContain("targets");
    expect(feature("team-leaders", "check-ins")?.only).toBe("MXP team leaders only");
    expect(feature("team-leaders", "confirm-hours")?.only).toBeUndefined();
    expect(feature("mc", "plan-meetings")?.only).toBe("MCVPs only");
  });

  it("keeps the admin tools to the MCM IM and the national roles with the admin right", () => {
    expect(ids(guideFor("mcm-im")!)).toEqual(expect.arrayContaining(["access", "member-sync", "privacy-requests", "audit-log"]));
    expect(ids(guideFor("mcp")!)).toContain("access");
    expect(ids(guideFor("mcp")!)).not.toContain("audit-log");
    for (const slug of ["mc", "lcp", "lcvp-mxp", "lcvp", "team-leaders", "members"]) expect(guideFor(slug)!.areas.map((a) => a.key)).not.toContain("admin");
  });

  it("describes admin tools by their opening line only", () => {
    for (const g of all) for (const f of g.areas.find((a) => a.key === "admin")?.features ?? []) expect(f.highlights).toEqual([]);
  });

  it("never mentions secrets, testing tools, addresses or pulse answers", () => {
    const text = JSON.stringify(all);
    for (const word of [/token/i, /secret/i, /password/i, /view as/i, /:\/\//, /pulse results/i, /who hasn't answered/i, /start of its ID/i]) expect(text).not.toMatch(word);
  });

  it("has a screenshot on disk for every feature that shows one", () => {
    const shots = new Set(all.flatMap((g) => g.areas.flatMap((a) => a.features.flatMap((f) => (f.shot ? [f.shot.src] : [])))));
    expect(shots.size).toBe(21);
    for (const src of shots) expect(existsSync(join("public", src)), src).toBe(true);
  });
});
