import { describe, expect, it } from "vitest";

import { safeReturnTo } from "@/lib/security/return-to";

describe("safeReturnTo", () => {
  it.each([
    ["/app", "/app"],
    ["/app/people/12?tab=history#roles", "/app/people/12?tab=history#roles"],
  ])("keeps %s", (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });

  it.each([
    [null],
    [""],
    ["https://evil.example/app"],
    ["//evil.example/app"],
    ["/\\evil.example"],
    ["/app/../admin"],
    ["/apple"],
    ["/privacy"],
    ["/app\n/x"],
    ["app"],
  ])("falls back for %j", (input) => {
    expect(safeReturnTo(input)).toBe("/app");
  });
});
