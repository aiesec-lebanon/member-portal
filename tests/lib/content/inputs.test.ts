import { describe, expect, it } from "vitest";

import { itemSchema, pageTextSchema, quoteSchema } from "@/lib/content/inputs";
import { sectionByTab } from "@/lib/content/sections";
import { PAGE_TEXT, PAGE_TEXT_KEYS } from "@/lib/content/text";
import { parseForm } from "@/lib/forms";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
};

describe("itemSchema", () => {
  const events = itemSchema(sectionByTab("events")!);
  const numbers = itemSchema(sectionByTab("numbers")!);

  it("reads only the fields a section uses and publishes or drafts", () => {
    const parsed = parseForm(events, form({ title: " National outings ", note: "Every quarter", body: "Trips.", image: "outing", intent: "publish" }));
    expect(parsed.data).toEqual({ title: "National outings", body: "Trips.", note: "Every quarter", image: "outing", visible: true });
    expect(parseForm(numbers, form({ title: "2", body: "Local committees", note: "ignored", image: "outing", intent: "draft" })).data).toEqual({
      title: "2",
      body: "Local committees",
      note: "",
      image: null,
      visible: false,
    });
  });

  it("explains empty, long and unknown values per field and keeps what was typed", () => {
    const parsed = parseForm(events, form({ title: "", note: "x".repeat(41), body: "Trips.", image: "../../etc", intent: "publish" }));
    expect(parsed.state?.errors).toEqual({
      title: "This can't be empty.",
      note: "Keep it to 40 characters or fewer.",
      image: "Pick a photo from the list.",
    });
    expect(parsed.state?.values.body).toBe("Trips.");
  });

  it("ignores fields a section doesn't use, sent or not", () => {
    expect(parseForm(numbers, form({ title: "2", body: "Local committees", intent: "publish" })).data).toEqual({
      title: "2",
      body: "Local committees",
      note: "",
      image: null,
      visible: true,
    });
  });

  it("allows no photo", () => {
    expect(parseForm(events, form({ title: "A", note: "B", body: "C", image: "", intent: "draft" })).data?.image).toBeNull();
  });
});

describe("quoteSchema", () => {
  const quote = { quote: "I grew here.", displayName: "Rana A.", role: "Team leader", officeId: "1001" };
  const consent = { consentGivenOn: "2026-12-01", consentVersion: "2026-12", consentConfirmed: "on" };

  it("saves a draft without consent", () => {
    expect(parseForm(quoteSchema, form({ ...quote, officeId: "", intent: "draft" })).data).toEqual({
      quote: "I grew here.",
      displayName: "Rana A.",
      role: "Team leader",
      officeId: null,
      consentGivenOn: null,
      consentVersion: null,
      visible: false,
    });
  });

  it("publishes only with the date, the wording and a written confirmation", () => {
    expect(parseForm(quoteSchema, form({ ...quote, intent: "publish" })).state?.errors).toEqual({
      consentGivenOn: "Add the date they agreed.",
      consentVersion: "Pick the wording they agreed to.",
      consentConfirmed: "Confirm they agreed in writing.",
    });
    const unconfirmed = { consentGivenOn: consent.consentGivenOn, consentVersion: consent.consentVersion };
    expect(Object.keys(parseForm(quoteSchema, form({ ...quote, ...unconfirmed, intent: "draft" })).state?.errors ?? {})).toEqual(["consentConfirmed"]);
    expect(parseForm(quoteSchema, form({ ...quote, ...consent, intent: "publish" })).data).toMatchObject({
      officeId: 1001,
      consentGivenOn: new Date("2026-12-01T00:00:00Z"),
      consentVersion: "2026-12",
      visible: true,
    });
  });

  it("refuses a consent date in the future and an unknown wording", () => {
    const errors = parseForm(quoteSchema, form({ ...quote, ...consent, consentGivenOn: "2999-01-01", consentVersion: "2001-01", intent: "draft" })).state?.errors;
    expect(errors).toEqual({ consentGivenOn: "This date is in the future.", consentVersion: "Pick a wording from the list." });
  });
});

describe("pageTextSchema", () => {
  const defaults = Object.fromEntries(PAGE_TEXT_KEYS.map((k) => [k, PAGE_TEXT[k].value]));

  it("accepts the defaults and lets optional text be empty", () => {
    expect(parseForm(pageTextSchema, form(defaults)).data).toEqual(defaults);
  });

  it("needs required text and a real contact email", () => {
    const errors = parseForm(pageTextSchema, form({ ...defaults, "home.heroTitle": " ", "site.contactEmail": "not-an-email" })).state?.errors;
    expect(errors).toEqual({ "home.heroTitle": "This can't be empty.", "site.contactEmail": "Use a full email address." });
  });
});
