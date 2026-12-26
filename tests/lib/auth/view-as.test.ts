import { beforeEach, describe, expect, it, vi } from "vitest";

import { grantsFor, NO_RIGHTS, resolveRights } from "@/lib/access/rights";

const settings = vi.hoisted(() => ({ VIEW_AS: "on", VERCEL_ENV: "preview" as string | undefined, SESSION_SECRET: "s".repeat(32) }));
vi.mock("@/lib/env", () => ({ env: () => settings }));
vi.mock("@/lib/db", () => ({ db: () => ({}) }));

const { openViewAs, sealViewAs, viewAsEnabled } = await import("@/lib/auth/view-as");

const NOW = 1_800_000_000_000;
const view = { role: "lcvp_mxp" as const, officeId: 1001, fn: null, label: "LCVP MXP, AIESEC in LAU", exp: NOW + 1000, sid: "session-a" };

describe("View as", () => {
  beforeEach(() => {
    settings.VIEW_AS = "on";
    settings.VERCEL_ENV = "preview";
  });

  it("is never on in production, whatever VIEW_AS says", () => {
    expect(viewAsEnabled()).toBe(true);
    settings.VERCEL_ENV = "production";
    expect(viewAsEnabled()).toBe(false);
    settings.VERCEL_ENV = undefined;
    settings.VIEW_AS = "off";
    expect(viewAsEnabled()).toBe(false);
  });

  it("opens only its own, unexpired cookie for the same session", () => {
    const sealed = sealViewAs(view);
    expect(openViewAs(sealed, "session-a", NOW)).toMatchObject({ role: "lcvp_mxp", officeId: 1001 });
    expect(openViewAs(sealed, "session-b", NOW)).toBeNull();
    expect(openViewAs(sealed, "session-a", NOW + 1000)).toBeNull();
    const [payload, mac] = sealed.split(".");
    const forged = Buffer.from(JSON.stringify({ ...view, role: "mcp" })).toString("base64url");
    expect(openViewAs(`${forged}.${mac}`, "session-a", NOW)).toBeNull();
    expect(openViewAs(`${payload}.x${mac.slice(1)}`, "session-a", NOW)).toBeNull();
    expect(openViewAs(undefined, "session-a", NOW)).toBeNull();
    settings.VERCEL_ENV = "production";
    expect(openViewAs(sealed, "session-a", NOW)).toBeNull();
  });

  it("turns each role into the rights the access matrix gives it", () => {
    const matrix = [
      { role: "lcvp_mxp", right: "see" },
      { role: "lcvp_mxp", right: "move" },
      { role: "mcvp_mxp", right: "rounds" },
      { role: "mcvp_mxp", right: "see" },
      { role: "tl_other", right: "interview" },
    ];
    expect(resolveRights(grantsFor("lcvp_mxp", 1001, null), matrix)).toMatchObject({ see: [1001], move: [1001], rounds: false });
    expect(resolveRights(grantsFor("mcvp_mxp", 1001, null), matrix)).toMatchObject({ see: "all", rounds: true });
    expect(resolveRights(grantsFor("tl_other", 1001, "Marketing"), matrix)).toMatchObject({ see: [], interview: [1001] });
    expect(resolveRights(grantsFor("member_other", 1001, "Marketing"), matrix)).toEqual(NO_RIGHTS);
    expect(resolveRights(grantsFor("mcm_im", 1001, null), [{ role: "mcm_im", right: "admin" }]).admin).toBe(true);
  });
});
