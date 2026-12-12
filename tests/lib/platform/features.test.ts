import { readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { FEATURES, featureOf } from "@/lib/platform/features";

const dirs = (path: string) =>
  readdirSync(join(process.cwd(), path), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

describe("features", () => {
  it("names every part of the portal", () => {
    // /app/view-as only holds the route that ends View as.
    const parts = [...dirs("app/app").filter((d) => d !== "admin" && d !== "view-as"), ...dirs("app/app/admin").map((d) => `admin/${d}`)];
    expect(parts.filter((p) => !(p in FEATURES))).toEqual([]);
  });

  it("finds the feature from a path", () => {
    expect(featureOf("/app")).toBe("home");
    expect(featureOf("/app/people/42?tab=roles")).toBe("people");
    expect(featureOf("/app/admin/bugs")).toBe("admin/bugs");
    expect(featureOf("/app/admin")).toBeNull();
    expect(featureOf("/app/view-as/exit")).toBeNull();
    expect(featureOf("/apply")).toBeNull();
    expect(featureOf("/app/nothing-here")).toBeNull();
  });
});
