import { describe, expect, it } from "vitest";

import {
  detailsSchema,
  displayPhone,
  type DetailsValues,
  type ExpaDetails,
  expaUpdate,
  fieldSource,
  fromExpa,
  memberFieldsAfterSave,
  normalisePhone,
} from "@/lib/people/details";

const LAU = { id: "8b0b7a8e-3f39-4a8e-9c55-0f1f1e1c1a01", title: "Lebanese American University", note: "LAU" };
const AUB = { id: "8b0b7a8e-3f39-4a8e-9c55-0f1f1e1c1a02", title: "American University of Beirut", note: "AUB" };
const today = new Date("2026-12-11T10:00:00Z");

const empty: DetailsValues = { phone: null, email: null, birthday: null, universityId: null, universityOther: null, fieldOfStudy: null, graduationYear: null };
const expa = (overrides: Partial<ExpaDetails> = {}): ExpaDetails => ({
  phone: null,
  countryCode: null,
  contactEmail: null,
  email: null,
  dob: null,
  academics: [],
  ...overrides,
});

describe("normalisePhone", () => {
  it.each([
    ["03 123 456", "+9613123456"],
    ["3123456", "+9613123456"],
    ["71 234 567", "+96171234567"],
    ["81-234-567", "+96181234567"],
    ["01 234 567", "+9611234567"],
    ["+961 71 234 567", "+96171234567"],
    ["00961 3 123 456", "+9613123456"],
    ["+33 6 12 34 56 78", "+33612345678"],
  ])("reads %s as %s", (typed, e164) => {
    expect(normalisePhone(typed)).toBe(e164);
  });

  it("adds the country code EXPA keeps apart", () => {
    expect(normalisePhone("71234567", "+961")).toBe("+96171234567");
    expect(normalisePhone("06 12 34 56 78", "+33")).toBe("+33612345678");
    expect(normalisePhone("71234567", "LB")).toBe("+96171234567");
  });

  it.each(["", "12", "call me", "+0 123 456 789", "+1234567890123456"])("refuses %j", (typed) => {
    expect(normalisePhone(typed)).toBeNull();
  });

  it("shows Lebanese numbers in their usual groups", () => {
    expect(displayPhone("+9613123456")).toBe("+961 3 123 456");
    expect(displayPhone("+96171234567")).toBe("+961 71 234 567");
    expect(displayPhone("+33612345678")).toBe("+33612345678");
  });
});

describe("fromExpa", () => {
  it("maps what EXPA holds, using the latest studies", () => {
    const details = fromExpa(
      expa({
        phone: "71 234 567",
        countryCode: "+961",
        contactEmail: "lea@example.com",
        email: "masked@expa.example",
        dob: "2005-03-14",
        academics: [
          { organisationName: "Notre Dame University", title: "BA", backgrounds: [], startDate: "2019-09-01", endDate: "2022-06-30" },
          { organisationName: "lebanese american university", title: "BS", backgrounds: ["Computer Science"], startDate: "2024-09-01", endDate: "2028-06-30" },
        ],
      }),
      [LAU, AUB],
      today,
    );
    expect(details).toEqual({
      phone: "+96171234567",
      email: "lea@example.com",
      birthday: new Date("2005-03-14T00:00:00Z"),
      universityId: LAU.id,
      universityOther: null,
      fieldOfStudy: "Computer Science",
      graduationYear: 2028,
    });
  });

  it("matches a university by its short name and keeps unknown ones as Other", () => {
    const study = (organisationName: string) => ({ organisationName, title: null, backgrounds: [], startDate: null, endDate: null });
    expect(fromExpa(expa({ academics: [study("AUB")] }), [LAU, AUB], today).universityId).toBe(AUB.id);
    expect(fromExpa(expa({ academics: [study(" Saint Joseph University ")] }), [LAU, AUB], today)).toMatchObject({
      universityId: null,
      universityOther: "Saint Joseph University",
    });
  });

  it("puts studies still running first and falls back to the degree title", () => {
    const details = fromExpa(
      expa({
        academics: [
          { organisationName: "AUB", title: "Engineering", backgrounds: [], startDate: "2025-09-01", endDate: null },
          { organisationName: "LAU", title: "BS", backgrounds: [], startDate: "2020-09-01", endDate: "2030-06-30" },
        ],
      }),
      [LAU, AUB],
      today,
    );
    expect(details).toMatchObject({ universityId: AUB.id, fieldOfStudy: "Engineering", graduationYear: null });
  });

  it("reads EXPA's date-times for studies", () => {
    const details = fromExpa(
      expa({
        academics: [
          { organisationName: "LAU", title: "BS", backgrounds: ["Computer Science"], startDate: "2024-09-01T00:00:00Z", endDate: "2028-06-30T00:00:00Z" },
          { organisationName: "AUB", title: "BA", backgrounds: [], startDate: "2019-09-01T00:00:00Z", endDate: "2023-06-30T00:00:00Z" },
        ],
      }),
      [LAU, AUB],
      today,
    );
    expect(details).toMatchObject({ universityId: LAU.id, fieldOfStudy: "Computer Science", graduationYear: 2028 });
  });

  it("leaves odd values empty instead of guessing", () => {
    expect(fromExpa(expa({ phone: "n/a", contactEmail: "not an email", email: "", dob: "2030-01-01" }), [], today)).toEqual(empty);
    expect(fromExpa(expa({ dob: "2005-02-30", contactEmail: null, email: "lea@example.com" }), [], today)).toMatchObject({
      birthday: null,
      email: "lea@example.com",
    });
  });
});

describe("whose value a field holds", () => {
  const fromEXPA: DetailsValues = { ...empty, phone: "+96171234567", universityId: LAU.id, fieldOfStudy: "Computer Science" };

  it("lets sign-in refresh every field the member hasn't set, emptying it if EXPA did", () => {
    expect(expaUpdate({ ...empty, phone: "+9613123456" }, ["fieldOfStudy"])).toEqual({
      phone: "+9613123456",
      email: null,
      birthday: null,
      universityId: null,
      universityOther: null,
      graduationYear: null,
    });
  });

  it("makes a field the member's only when they change it, and hands it back when they empty it", () => {
    const saved = { ...fromEXPA, phone: "+96171234567", fieldOfStudy: "Computer Science and Data", universityId: null };
    expect(memberFieldsAfterSave(fromEXPA, [], saved)).toEqual(["fieldOfStudy"]);
    expect(memberFieldsAfterSave(fromEXPA, ["phone", "university"], saved)).toEqual(["phone", "fieldOfStudy"]);
    expect(memberFieldsAfterSave(null, [], { ...empty, email: "lea@example.com" })).toEqual(["email"]);
  });

  it("treats a change of case or spacing as the same value", () => {
    expect(memberFieldsAfterSave(fromEXPA, [], { ...fromEXPA, fieldOfStudy: "computer  science" })).toEqual([]);
  });

  it("tells the form where each value came from", () => {
    expect(fieldSource(fromEXPA, [], "phone")).toBe("expa");
    expect(fieldSource(fromEXPA, ["phone"], "phone")).toBe("member");
    expect(fieldSource(fromEXPA, [], "email")).toBeNull();
    expect(fieldSource(null, [], "phone")).toBeNull();
  });
});

describe("detailsSchema", () => {
  const schema = detailsSchema([LAU, AUB], today);
  const errors = (input: Record<string, string>) => {
    const result = schema.safeParse(input);
    return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
  };

  it("accepts an empty form", () => {
    expect(schema.parse({})).toEqual({ ...empty, emergencyName: null, emergencyRelation: null, emergencyPhone: null });
  });

  it("reads a full form", () => {
    expect(
      schema.parse({
        phone: "71 234 567",
        email: " lea@example.com ",
        birthday: "2005-03-14",
        university: LAU.id,
        universityOther: "ignored",
        fieldOfStudy: " Computer Science ",
        graduationYear: "2028",
        emergencyName: "Mona Nassar",
        emergencyRelation: "Mother",
        emergencyPhone: "03 123 456",
      }),
    ).toEqual({
      phone: "+96171234567",
      email: "lea@example.com",
      birthday: new Date("2005-03-14T00:00:00Z"),
      universityId: LAU.id,
      universityOther: null,
      fieldOfStudy: "Computer Science",
      graduationYear: 2028,
      emergencyName: "Mona Nassar",
      emergencyRelation: "Mother",
      emergencyPhone: "+9613123456",
    });
  });

  it("takes a typed university name when Other is picked", () => {
    expect(schema.parse({ university: "other", universityOther: "Saint Joseph University" })).toMatchObject({
      universityId: null,
      universityOther: "Saint Joseph University",
    });
    expect(errors({ university: "other" })).toEqual({ universityOther: "Type your university's name." });
  });

  it("explains each format problem", () => {
    expect(errors({ phone: "12", email: "lea@", birthday: "2027-01-01", university: "harvard", graduationYear: "1900" })).toEqual({
      phone: "Use a number such as 71 234 567, or one with its country code.",
      email: "Use an email such as name@example.com.",
      birthday: "Use a date in the past.",
      university: "Pick your university from the list, or Other.",
      graduationYear: "Pick a year from the list.",
    });
    expect(errors({ birthday: "2026-02-30" })).toEqual({ birthday: "Use a full date." });
  });

  it("shows every problem at once", () => {
    expect(errors({ phone: "12", university: "other", emergencyName: "Mona" })).toEqual({
      phone: "Use a number such as 71 234 567, or one with its country code.",
      universityOther: "Type your university's name.",
      emergencyPhone: "Add their phone number too.",
    });
  });

  it("needs both a name and a phone for an emergency contact", () => {
    expect(errors({ emergencyName: "Mona" })).toEqual({ emergencyPhone: "Add their phone number too." });
    expect(errors({ emergencyPhone: "03 123 456" })).toEqual({ emergencyName: "Add their name too." });
  });
});
