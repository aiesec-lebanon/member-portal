import { describe, expect, it } from "vitest";

import { offerSchema } from "@/lib/benefits/inputs";

const valid = {
  partner: "Café Younes",
  title: "15% off every drink",
  howToRedeem: "Show the offer on your phone at the counter.",
  category: "FOOD",
};

const errors = (input: Record<string, unknown>) => {
  const result = offerSchema.safeParse(input);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe("offerSchema", () => {
  it("accepts an offer with only the required answers, leaving the rest empty", () => {
    expect(offerSchema.parse({ ...valid, details: "", code: " ", link: "", officeId: "", expiresOn: "" })).toEqual({
      ...valid,
      details: "",
      code: null,
      link: null,
      officeId: null,
      expiresOn: null,
    });
  });

  it("reads every optional answer", () => {
    const offer = offerSchema.parse({ ...valid, code: " AIESEC15 ", link: "https://example.com/offer", officeId: "1001", expiresOn: "2027-01-31" });
    expect(offer).toMatchObject({ code: "AIESEC15", link: "https://example.com/offer", officeId: 1001, expiresOn: new Date("2027-01-31") });
  });

  it("explains missing answers", () => {
    expect(errors({ partner: " ", category: "GIFTS" })).toEqual({
      partner: "This can't be empty.",
      title: expect.any(String),
      howToRedeem: expect.any(String),
      category: "Pick a category.",
    });
  });

  it.each(["http://example.com", "javascript:alert(1)", "example.com", "https://localhost"])("refuses the link %s", (link) => {
    expect(errors({ ...valid, link })).toEqual({ link: "Use a full web address that starts with https://" });
  });

  it("keeps answers within their limits", () => {
    expect(errors({ ...valid, title: "x".repeat(81), code: "y".repeat(41) })).toEqual({
      title: "Keep it to 80 characters or fewer.",
      code: "Keep it to 40 characters or fewer.",
    });
  });
});
