import { describe, expect, it } from "vitest";

import { parseEnv } from "@/lib/env";

describe("parseEnv", () => {
  it("returns validated values", () => {
    expect(parseEnv({ GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec" }).GOOGLE_SCRIPT_URL).toContain("script.google.com");
  });

  it("names missing variables without echoing any values", () => {
    expect(() => parseEnv({ GOOGLE_SCRIPT_URL: "not-a-url-secret" })).toThrow(/GOOGLE_SCRIPT_URL/);
    expect(() => parseEnv({ GOOGLE_SCRIPT_URL: "not-a-url-secret" })).not.toThrow(/not-a-url-secret/);
  });

  it("treats blank values as unset and fills defaults", () => {
    const parsed = parseEnv({ GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/x/exec", GIS_SERVICE_TOKEN: "", DATABASE_URL: "" });
    expect(parsed.GIS_SERVICE_TOKEN).toBeUndefined();
    expect(parsed.DATABASE_URL).toBeUndefined();
    expect(parsed.GIS_GRAPHQL_URL).toBe("https://gis-api.aiesec.org/graphql");
  });
});
