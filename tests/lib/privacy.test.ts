import { describe, expect, it } from "vitest";

import { replyBy } from "@/lib/privacy";

describe("replyBy", () => {
  it.each([
    ["2026-12-11T10:00:00.000Z", "2027-01-11T10:00:00.000Z"],
    ["2027-01-31T10:00:00.000Z", "2027-02-28T10:00:00.000Z"],
    ["2028-01-30T22:30:00.000Z", "2028-02-29T22:30:00.000Z"],
    ["2026-03-31T00:00:00.000Z", "2026-04-30T00:00:00.000Z"],
  ])("gives %s one month, to %s", (asked, due) => {
    expect(replyBy(new Date(asked)).toISOString()).toBe(due);
  });
});
