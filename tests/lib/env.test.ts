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
});
