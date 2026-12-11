import { describe, expect, it } from "vitest";

import { dateRange, firstName, greeting, initials, longDate, monthYear, officeLabel, termLabel } from "@/lib/format";

describe("format", () => {
  it.each([
    [{ name: "AUB", kind: "LC" as const }, "AIESEC in AUB"],
    [{ name: "AIESEC in LAU", kind: "LC" as const }, "AIESEC in LAU"],
    [{ name: "Lebanon", kind: "MC" as const }, "AIESEC in Lebanon"],
  ])("labels office %o as %s", (office, label) => {
    expect(officeLabel(office)).toBe(label);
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

  it("names a term by its years, only when it spans two", () => {
    expect(termLabel(new Date("2026-08-01"), new Date("2027-07-31"))).toBe("Term 26.27");
    expect(termLabel(new Date("2026-02-01"), new Date("2026-07-31"))).toBeNull();
    expect(termLabel(null, new Date("2027-07-31"))).toBeNull();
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
  });

  it.each([
    ["2026-08-01", "2027-07-31", "Aug 2026 to Jul 2027"],
    ["2026-08-01", null, "Since Aug 2026"],
    [null, "2027-07-31", "Until Jul 2027"],
    [null, null, "Dates not set in EXPA"],
  ])("describes a role from %s to %s", (start, end, expected) => {
    expect(dateRange(start ? new Date(start) : null, end ? new Date(end) : null)).toBe(expected);
  });
});
