import { describe, expect, it } from "vitest";

import { handoverSchema, setupTaskSchema, surveySchema } from "@/lib/onboarding/inputs";

const task = (overrides: Record<string, string> = {}) => ({ title: "Meet your buddy", details: "", link: "", forWhom: "MEMBER", dueDays: "10", ...overrides });

describe("setupTaskSchema", () => {
  it("accepts a task with no link", () => {
    expect(setupTaskSchema.parse(task())).toEqual({ title: "Meet your buddy", details: "", link: null, forWhom: "MEMBER", dueDays: 10 });
  });

  it.each(["https://aiesec.org/way", "/app/profile/details", "/app/handover", "/app/people?view=list"])("accepts the link %s", (link) => {
    expect(setupTaskSchema.safeParse(task({ link })).success).toBe(true);
  });

  it.each(["http://aiesec.org", "javascript:alert(1)", "/app", "//evil.example", "/api/cron/nightly", "/app/../api/cron/nightly", "/app/", "ftp://x.org"])("refuses the link %s", (link) => {
    expect(setupTaskSchema.safeParse(task({ link })).success).toBe(false);
  });

  it("keeps days between 0 and 120", () => {
    expect(setupTaskSchema.safeParse(task({ dueDays: "0" })).success).toBe(true);
    expect(setupTaskSchema.safeParse(task({ dueDays: "121" })).success).toBe(false);
    expect(setupTaskSchema.safeParse(task({ dueDays: "2.5" })).success).toBe(false);
  });

  it("needs a title and a known person", () => {
    expect(setupTaskSchema.safeParse(task({ title: " " })).success).toBe(false);
    expect(setupTaskSchema.safeParse(task({ forWhom: "LCP" })).success).toBe(false);
  });
});

describe("surveySchema", () => {
  it("takes a reason and a score from 0 to 10", () => {
    expect(surveySchema.parse({ reason: "STUDIES", recommend: "0", comment: " " })).toEqual({ reason: "STUDIES", recommend: 0, comment: "" });
    expect(surveySchema.safeParse({ reason: "STUDIES", recommend: "11", comment: "" }).success).toBe(false);
    expect(surveySchema.safeParse({ reason: "", recommend: "5", comment: "" }).success).toBe(false);
  });
});

describe("handoverSchema", () => {
  it("trims, and allows an empty text to remove it", () => {
    expect(handoverSchema.parse({ body: "  Files are in the drive.  " }).body).toBe("Files are in the drive.");
    expect(handoverSchema.parse({ body: "" }).body).toBe("");
    expect(handoverSchema.safeParse({ body: "x".repeat(20001) }).success).toBe(false);
  });
});
