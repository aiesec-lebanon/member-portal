import { afterEach, describe, expect, it, vi } from "vitest";

import { applicationSchema, parseBirthday, sendApplication } from "@/lib/apply";

vi.mock("@/lib/env", () => ({ env: () => ({ GOOGLE_SCRIPT_URL: "https://sheets.example/exec" }) }));

const today = new Date("2026-12-11T10:00:00Z");
const universities = ["Lebanese American University", "American University of Beirut"];
const valid = {
  name: "Maya Haddad",
  email: "maya@lau.edu",
  phone: "+961 3 123 456",
  university: "Lebanese American University",
  birthday: "14 / 05 / 2005",
};

describe("parseBirthday", () => {
  it.each([
    ["14/05/2005", "2005-05-14"],
    ["14 / 05 / 2005", "2005-05-14"],
    ["1-2-2004", "2004-02-01"],
    ["29.02.2004", "2004-02-29"],
  ])("reads %s", (input, iso) => {
    expect(parseBirthday(input, today)).toBe(iso);
  });

  it.each(["31/02/2005", "2005-05-14", "14/05/2027", "01/01/1900", "fourteen", ""])("refuses %s", (input) => {
    expect(parseBirthday(input, today)).toBeNull();
  });
});

describe("applicationSchema", () => {
  const schema = applicationSchema(universities, today);

  it("accepts a complete application and reads the optional consent", () => {
    expect(schema.parse({ ...valid, keepForNextRound: "on" })).toMatchObject({ birthday: "2005-05-14", keepForNextRound: true });
    expect(schema.parse(valid).keepForNextRound).toBe(false);
  });

  it("explains each problem in plain words", () => {
    const result = schema.safeParse({ ...valid, email: "maya@", phone: "123", university: "Saint Joseph University", birthday: "31/02/2005" });
    expect(result.success).toBe(false);
    expect(Object.fromEntries(result.error!.issues.map((i) => [i.path[0], i.message]))).toEqual({
      email: "Enter a full email address, like maya@lau.edu",
      phone: "Enter a phone number, like +961 3 123 456",
      university: "Choose your university.",
      birthday: "Enter your date of birth as DD / MM / YYYY.",
    });
  });
});

describe("sendApplication", () => {
  afterEach(() => vi.unstubAllGlobals());
  const application = { ...valid, birthday: "2005-05-14", keepForNextRound: false };

  it("posts the application as JSON and reports success", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetch);
    expect(await sendApplication(application)).toBe(true);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(application);
  });

  it("reports a refusal or a network failure instead of hiding it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 500 })));
    expect(await sendApplication(application)).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await sendApplication(application)).toBe(false);
  });
});
