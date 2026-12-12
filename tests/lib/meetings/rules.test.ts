import { describe, expect, it } from "vitest";

import { feedKey, feedToken, newFeedKey } from "@/lib/meetings/feed";
import { feedIcs, meetingIcs } from "@/lib/meetings/ics";
import { attendanceRate, canMarkAt, meetingHours, termBounds } from "@/lib/meetings/rules";

const at = (iso: string) => new Date(iso);

describe("canMarkAt", () => {
  const meeting = { startsAt: at("2026-12-10T16:00:00Z"), cancelledAt: null };
  it("opens an hour before and closes two weeks after the start", () => {
    expect(canMarkAt(meeting, at("2026-12-10T14:59:59Z"))).toBe(false);
    expect(canMarkAt(meeting, at("2026-12-10T15:00:00Z"))).toBe(true);
    expect(canMarkAt(meeting, at("2026-12-24T16:00:00Z"))).toBe(true);
    expect(canMarkAt(meeting, at("2026-12-24T16:00:01Z"))).toBe(false);
  });
  it("stays closed for a cancelled meeting", () => {
    expect(canMarkAt({ ...meeting, cancelledAt: at("2026-12-09T10:00:00Z") }, at("2026-12-10T16:00:00Z"))).toBe(false);
  });
});

describe("hours and rates", () => {
  it("measures a meeting to the tenth of an hour", () => {
    expect(meetingHours(at("2026-12-10T16:00:00Z"), at("2026-12-10T17:30:00Z"))).toBe(1.5);
    expect(meetingHours(at("2026-12-10T16:00:00Z"), at("2026-12-10T16:20:00Z"))).toBe(0.3);
    expect(meetingHours(at("2026-12-10T16:00:00Z"), at("2026-12-10T15:00:00Z"))).toBe(0);
  });
  it("leaves excused and unmarked meetings out of the rate", () => {
    expect(attendanceRate(["PRESENT", "LATE", "ABSENT", "EXCUSED", null])).toBe(67);
    expect(attendanceRate(["EXCUSED", null])).toBeNull();
  });
});

describe("termBounds", () => {
  it("runs from 1 July to 30 June, Beirut time", () => {
    expect(termBounds("26.27")).toEqual({ from: at("2026-06-30T21:00:00Z"), to: at("2027-06-30T21:00:00Z") });
    expect(termBounds("99.00")).toEqual({ from: at("2099-06-30T21:00:00Z"), to: at("2100-06-30T21:00:00Z") });
    expect(termBounds("26.28")).toBeNull();
    expect(termBounds("2026")).toBeNull();
  });
});

describe("meetingIcs", () => {
  const meeting = {
    id: "5b1c",
    title: "General assembly, December",
    startsAt: at("2026-12-10T16:00:00Z"),
    endsAt: at("2026-12-10T18:00:00Z"),
    place: "LAU Byblos; room 204",
    link: null,
    agenda: "1. Welcome\n2. Projects",
    cancelled: false,
  };
  it("writes a calendar event with escaped text and CRLF lines", () => {
    const ics = meetingIcs(meeting, at("2026-12-01T08:00:00.123Z"));
    expect(ics).toContain("DTSTART:20261210T160000Z\r\nDTEND:20261210T180000Z");
    expect(ics).toContain("SUMMARY:General assembly\\, December");
    expect(ics).toContain("LOCATION:LAU Byblos\\; room 204");
    expect(ics).toContain("DESCRIPTION:1. Welcome\\n2. Projects");
    expect(ics).toContain("DTSTAMP:20261201T080000Z");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("folds long lines and marks cancelled meetings", () => {
    const ics = meetingIcs({ ...meeting, agenda: "é".repeat(80), cancelled: true }, at("2026-12-01T08:00:00Z"));
    expect(ics.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(ics).toContain("STATUS:CANCELLED");
  });

  it("writes a member's feed with meetings and away days as whole days", () => {
    const ics = feedIcs([meeting], [{ id: "a1", title: "Away: exams", startsOn: at("2026-12-14T00:00:00Z"), endsOn: at("2026-12-16T00:00:00Z") }], at("2026-12-01T08:00:00Z"));
    expect(ics).toContain("X-WR-CALNAME:AIESEC in Lebanon");
    expect(ics).toContain("UID:5b1c@members.aieseclb.org");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261214\r\nDTEND;VALUE=DATE:20261217\r\nSUMMARY:Away: exams");
    expect(feedIcs([], [], at("2026-12-01T08:00:00Z"))).not.toContain("BEGIN:VEVENT");
  });
});

describe("calendar link", () => {
  const secret = "a-secret-that-is-long-enough-for-tests";
  it("reads back only keys this server signed", () => {
    const key = newFeedKey();
    expect(key).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const token = feedToken(key, secret);
    expect(feedKey(token, secret)).toBe(key);
    expect(feedKey(`${token}.ics`, secret)).toBe(key);
    expect(feedKey(token, "another-secret-that-is-long-enough")).toBeNull();
    expect(feedKey(`${newFeedKey()}.${token.split(".")[1]}`, secret)).toBeNull();
    expect(feedKey(key, secret)).toBeNull();
  });
});
