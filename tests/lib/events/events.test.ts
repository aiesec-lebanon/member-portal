import { describe, expect, it } from "vitest";

import { eventSchema } from "@/lib/events/inputs";
import { byTerm, canMarkAt } from "@/lib/events/rules";

const event = (overrides: Record<string, string> = {}) => ({
  title: "Local conference",
  kind: "CONFERENCE",
  officeId: "1001",
  date: "2027-03-05",
  from: "16:00",
  endDate: "2027-03-07",
  to: "14:00",
  place: "Byblos",
  link: "",
  about: "",
  ...overrides,
});
const errors = (o: Record<string, string>) => eventSchema.safeParse(event(o)).error?.issues.map((i) => i.path.join("."));

describe("eventSchema", () => {
  it("reads Beirut times across days", () => {
    const e = eventSchema.parse(event());
    expect(e.startsAt).toEqual(new Date("2027-03-05T14:00:00Z"));
    expect(e.endsAt).toEqual(new Date("2027-03-07T12:00:00Z"));
    expect(e).toMatchObject({ officeId: 1001, link: null, about: null });
  });

  it("ends the same day when no end date is given", () => {
    const e = eventSchema.parse(event({ endDate: "", from: "18:00", to: "21:00" }));
    expect(e.endsAt).toEqual(new Date("2027-03-05T19:00:00Z"));
  });

  it("needs an end after the start, at most 14 days, a place or a link, and a host", () => {
    expect(errors({ endDate: "", to: "15:00" })).toEqual(["to"]);
    expect(errors({ endDate: "2027-03-20" })).toEqual(["endDate"]);
    expect(errors({ place: "" })).toEqual(["place"]);
    expect(errors({ place: "", link: "https://meet.google.com/abc-defg-hij" })).toBeUndefined();
    expect(errors({ link: "http://example.org" })).toEqual(["link"]);
    expect(errors({ officeId: "" })).toEqual(["officeId"]);
  });
});

describe("canMarkAt", () => {
  const e = { startsAt: new Date("2027-03-05T14:00:00Z"), endsAt: new Date("2027-03-07T12:00:00Z"), cancelledAt: null };
  it("opens at the start and closes 30 days after the end", () => {
    expect(canMarkAt(e, new Date("2027-03-05T13:59:00Z"))).toBe(false);
    expect(canMarkAt(e, new Date("2027-03-05T14:00:00Z"))).toBe(true);
    expect(canMarkAt(e, new Date("2027-04-06T12:00:00Z"))).toBe(true);
    expect(canMarkAt(e, new Date("2027-04-06T12:01:00Z"))).toBe(false);
  });

  it("stays closed for a cancelled event", () => {
    expect(canMarkAt({ ...e, cancelledAt: new Date("2027-03-01") }, new Date("2027-03-06"))).toBe(false);
  });
});

describe("byTerm", () => {
  it("groups by AIESEC term in Beirut time, newest first", () => {
    const at = (iso: string) => ({ startsAt: new Date(iso) });
    // 1 July 00:30 in Beirut is still 30 June in UTC.
    const groups = byTerm([at("2026-06-30T21:30:00Z"), at("2026-03-01T10:00:00Z"), at("2026-11-01T10:00:00Z")]);
    expect(groups.map((g) => [g.term, g.events.length])).toEqual([["26.27", 2], ["25.26", 1]]);
    expect(groups[0].events[0].startsAt).toEqual(new Date("2026-11-01T10:00:00Z"));
  });
});
