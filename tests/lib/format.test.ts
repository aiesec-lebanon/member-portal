import { describe, expect, it } from "vitest";

import { birthdayWithAge, dateAndTime, dayRange, dayTime, firstName, functionName, greeting, initials, monthYear, officeLabel, publicOfficeLabel, roleDates, shortDate, shortDateTime, termOf, titleNamesTeam } from "@/lib/format";

describe("format", () => {
  it.each([
    [{ name: "AUB", kind: "LC" as const }, "AIESEC in AUB"],
    [{ name: "AIESEC in LAU", kind: "LC" as const }, "AIESEC in LAU"],
    [{ name: "AIESEC in Lebanon", kind: "MC" as const }, "Member Committee"],
  ])("labels office %o as %s", (office, label) => {
    expect(officeLabel(office)).toBe(label);
  });

  it("calls the MC the national board on public pages", () => {
    expect(publicOfficeLabel({ name: "AIESEC in Lebanon", kind: "MC" })).toBe("AIESEC in Lebanon national board");
    expect(publicOfficeLabel({ name: "AUB", kind: "LC" })).toBe("AIESEC in AUB");
  });

  it.each([
    ["Maya Khoury", "MK"],
    ["  rana  el  haddad ", "RH"],
    ["Cher", "C"],
    ["", ""],
  ])("takes initials of %j", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it("takes the first name", () => {
    expect(firstName(" Maya Khoury")).toBe("Maya");
  });

  it.each([
    ["2026-07-01", "26.27"],
    ["2026-08-15", "26.27"],
    ["2027-06-30", "26.27"],
    ["2026-02-01", "25.26"],
    ["2099-12-31", "99.00"],
  ])("puts %s in term %s", (iso, term) => {
    expect(termOf(new Date(iso))).toBe(term);
  });

  it.each([
    ["2026-12-15T07:00:00Z", "Good morning"],
    ["2026-12-15T10:00:00Z", "Good afternoon"],
    ["2026-12-15T16:30:00Z", "Good evening"],
  ])("greets by Beirut time at %s", (iso, expected) => {
    expect(greeting(new Date(iso))).toBe(expected);
  });

  it("formats dates for Lebanon", () => {
    expect(monthYear(new Date("2026-08-01"))).toBe("Aug 2026");
    expect(dayTime(new Date("2026-12-11T00:01:00Z"))).toBe("11 Dec, 02:01");
    expect(dateAndTime(new Date("2026-12-11T12:32:00Z"))).toBe("11 December 2026 at 14:32");
    expect(shortDate(new Date("2026-12-31T23:30:00Z"))).toBe("1 Jan 2027");
    expect(shortDateTime(new Date("2026-12-11T12:32:00Z"))).toBe("11 Dec 2026, 14:32");
  });

  it.each([
    ["2026-08-01", "2027-07-31", null],
    ["2026-07-01", "2027-06-30", null],
    ["2026-10-15", "2027-07-31", "Oct 2026 to Jul 2027"],
    ["2025-08-01", "2027-07-31", "Aug 2025 to Jul 2027"],
    ["2026-08-01", null, "Since Aug 2026"],
    [null, "2027-07-31", "Until Jul 2027"],
    [null, null, null],
  ])("gives a role from %s to %s the dates %s", (start, end, expected) => {
    expect(roleDates(start ? new Date(start) : null, end ? new Date(end) : null)).toBe(expected);
  });

  it("names a team once", () => {
    expect(functionName("IM - Information Management")).toBe("Information Management");
    expect(functionName("Marketing")).toBe("Marketing");
    expect(titleNamesTeam("MCM IM", "IM - Information Management")).toBe(true);
    expect(titleNamesTeam("LCVP Marketing", "Marketing")).toBe(true);
    expect(titleNamesTeam("Team Member", "Marketing")).toBe(false);
    expect(titleNamesTeam("Team Leader", "TL - Talent")).toBe(false);
  });

  it("shows a birthday with the age, counting this year's birthday only once it has passed", () => {
    const today = new Date("2026-12-11T10:00:00Z");
    expect(birthdayWithAge(new Date("2005-03-14"), today)).toBe("14 March 2005 (21)");
    expect(birthdayWithAge(new Date("2005-12-11"), today)).toBe("11 December 2005 (21)");
    expect(birthdayWithAge(new Date("2005-12-12"), today)).toBe("12 December 2005 (20)");
  });
});

describe("dayRange", () => {
  it("names one day, days in a month, and days across months and years in Beirut", () => {
    expect(dayRange(new Date("2027-03-05T14:00:00Z"), new Date("2027-03-05T19:00:00Z"))).toBe("5 Mar 2027");
    expect(dayRange(new Date("2027-03-05T14:00:00Z"), new Date("2027-03-07T12:00:00Z"))).toBe("5 to 7 Mar 2027");
    expect(dayRange(new Date("2027-03-30T14:00:00Z"), new Date("2027-04-02T12:00:00Z"))).toBe("30 Mar to 2 Apr 2027");
    expect(dayRange(new Date("2026-12-30T14:00:00Z"), new Date("2027-01-02T12:00:00Z"))).toBe("30 Dec 2026 to 2 Jan 2027");
    expect(dayRange(new Date("2027-03-05T22:30:00Z"), new Date("2027-03-05T23:30:00Z"))).toBe("6 Mar 2027");
  });
});
