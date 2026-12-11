import { describe, expect, it } from "vitest";

import { applicationSchema } from "@/lib/validations";

const valid = {
  name: "Maya Haddad",
  email: "maya@lau.edu",
  phone: "+961 3 123 456",
  university: "LAU",
  birthday: "2005-05-14",
};

describe("applicationSchema", () => {
  it("accepts a complete application", () => {
    expect(applicationSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an invalid email", () => {
    expect(applicationSchema.safeParse({ ...valid, email: "maya@" }).success).toBe(false);
  });

  it("rejects a filled honeypot field", () => {
    expect(applicationSchema.safeParse({ ...valid, website: "spam.example" }).success).toBe(false);
  });

  it("treats keeping details for the next round as optional", () => {
    const result = applicationSchema.safeParse({ ...valid, keepForNextRound: true });
    expect(result.success && result.data.keepForNextRound).toBe(true);
  });
});
