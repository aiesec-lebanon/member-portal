import { describe, expect, it } from "vitest";

import { birthdayWithAge, dateAndTime, dateRange, dayTime, firstName, greeting, initials, longDate, monthYear, officeLabel, publicOfficeLabel, shortDate, shortDateTime, termOf } from "@/lib/format";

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
    expect(longDate(new Date("2026-12-15T07:00:00Z"))).toBe("Tuesday 15 December");
    expect(monthYear(new Date("2026-08-01"))).toBe("Aug 2026");
    expect(dayTime(new Date("2026-12-11T00:01:00Z"))).toBe("11 Dec, 02:01");
    expect(dateAndTime(new Date("2026-12-11T12:32:00Z"))).toBe("11 December 2026 at 14:32");
    expect(shortDate(new Date("2026-12-31T23:30:00Z"))).toBe("1 Jan 2027");
    expect(shortDateTime(new Date("2026-12-11T12:32:00Z"))).toBe("11 Dec 2026, 14:32");
  });

  it.each([
    ["2026-08-01", "2027-07-31", "Aug 2026 to Jul 2027"],
    ["2026-08-01", null, "Since Aug 2026"],
    [null, "2027-07-31", "Until Jul 2027"],
    [null, null, "Dates not set in EXPA"],
  ])("describes a role from %s to %s", (start, end, expected) => {
    expect(dateRange(start ? new Date(start) : null, end ? new Date(end) : null)).toBe(expected);
  });

  it("shows a birthday with the age, counting this year's birthday only once it has passed", () => {
    const today = new Date("2026-12-11T10:00:00Z");
    expect(birthdayWithAge(new Date("2005-03-14"), today)).toBe("14 March 2005 (21)");
    expect(birthdayWithAge(new Date("2005-12-11"), today)).toBe("11 December 2005 (21)");
    expect(birthdayWithAge(new Date("2005-12-12"), today)).toBe("12 December 2005 (20)");
  });
});
