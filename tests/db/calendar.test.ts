import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { calendarFeed, calendarLink, makeCalendarLink, removeCalendarLink } from "@/lib/data/calendar";
import { exportMyData } from "@/lib/data/privacy";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { erasePersonalData } from "@/lib/jobs/retention";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));
vi.mock("@/lib/env", () => ({ env: () => ({ SESSION_SECRET: "a-session-secret-long-enough-for-tests", AIESEC_REDIRECT_URI: "https://members.example.org/api/auth/callback" }) }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const now = new Date("2026-12-12T09:00:00Z");
const member: Actor = { personId: 1, standing: "current", grants: [{ tier: "MEMBER", officeId: 1001, function: "Marketing" }] };
const alumnus: Actor = { personId: 2, standing: "alumni", grants: [] };
const token = (link: string) => link.split("/").at(-1)!;

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'AIESEC in LAU', 'LC', 182, now())`);
  for (const [id, name] of [[1, "Mira Aoun"], [2, "Omar Fakhoury"]] as const) {
    await t.prisma.person.create({ data: { id, fullName: name } });
    await t.prisma.position.create({
      data: { id: id * 10, personId: id, officeId: 1001, title: "Team Member", roleName: "TM", function: "Marketing", startsOn: new Date("2026-07-01"), endsOn: new Date("2027-06-30") },
    });
  }
  const meeting = (title: string, startsAt: string, extra: object = {}) =>
    t.prisma.meeting.create({
      data: { officeId: 1001, audience: "ALL", kind: "TEAM", title, startsAt: new Date(startsAt), endsAt: new Date(new Date(startsAt).getTime() + 3_600_000), link: "https://meet.example.org/abc", ...extra, invites: { create: [{ personId: 1 }] } },
    });
  await meeting("Marketing weekly", "2026-12-17T16:00:00Z");
  await meeting("Old kickoff", "2026-09-01T16:00:00Z");
  await meeting("Cancelled sync", "2026-12-18T16:00:00Z", { cancelledAt: now });
  await t.prisma.meeting.create({ data: { officeId: 1001, audience: "ALL", kind: "TEAM", title: "Someone else's", startsAt: new Date("2026-12-19T16:00:00Z"), endsAt: new Date("2026-12-19T17:00:00Z"), invites: { create: [{ personId: 2 }] } } });
  await t.prisma.awayPeriod.create({ data: { personId: 1, startsOn: new Date("2026-12-21"), endsOn: new Date("2026-12-23"), reason: "EXAMS" } });
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  const event = (officeId: number, title: string) =>
    t.prisma.event.create({ data: { officeId, kind: "SOCIAL", title, startsAt: new Date("2026-12-20T16:00:00Z"), endsAt: new Date("2026-12-20T20:00:00Z"), place: "Byblos" } });
  await event(182, "National conference");
  await event(1001, "LAU social");
  await event(1002, "AUB social");
});

afterAll(async () => {
  await t.stop();
});

describe("calendar link", () => {
  it("is made by current members only, and none exists until they ask", async () => {
    expect(await calendarLink(member)).toBeNull();
    await expect(makeCalendarLink(alumnus, now)).rejects.toThrow(Forbidden);
    await makeCalendarLink(member, now);
    expect(await calendarLink(member)).toMatch(/^https:\/\/members\.example\.org\/api\/calendar\/[\w-]{22}\.[\w-]{43}\.ics$/);
  });

  it("gives their meetings from 60 days back and their away days, nobody else's", async () => {
    const ics = (await calendarFeed(token((await calendarLink(member))!), now))!;
    expect(ics).toContain("SUMMARY:Marketing weekly");
    expect(ics).toContain("URL:https://meet.example.org/abc");
    expect(ics).toContain("SUMMARY:Away: exams");
    expect(ics).not.toContain("Old kickoff");
    expect(ics).not.toContain("Someone else's");
    const cancelled = ics.slice(ics.indexOf("SUMMARY:Cancelled sync"));
    expect(cancelled.slice(0, cancelled.indexOf("END:VEVENT"))).toContain("STATUS:CANCELLED");
    expect(ics.match(/URL:/g)).toHaveLength(1);
  });

  it("carries the events of their LC and the MC, not another LC's", async () => {
    const ics = (await calendarFeed(token((await calendarLink(member))!), now))!;
    expect(ics).toContain("SUMMARY:National conference");
    expect(ics).toContain("SUMMARY:LAU social");
    expect(ics).not.toContain("AUB social");
    expect(ics).toMatch(/UID:event-[0-9a-f-]{36}@/);
  });

  it("stops working when replaced, turned off, or not signed by us", async () => {
    const old = token((await calendarLink(member))!);
    await makeCalendarLink(member, now);
    const current = token((await calendarLink(member))!);
    expect(current).not.toBe(old);
    expect(await calendarFeed(old, now)).toBeNull();
    expect(await calendarFeed(`${current.slice(0, 22)}.${"A".repeat(43)}.ics`, now)).toBeNull();
    expect(await calendarFeed(current, now)).toContain("Marketing weekly");
    await removeCalendarLink(member);
    expect(await calendarLink(member)).toBeNull();
    expect(await calendarFeed(current, now)).toBeNull();
    expect(await t.prisma.auditEvent.count({ where: { action: { in: ["calendar.link", "calendar.unlink"] } } })).toBe(3);
  });

  it("is empty once the member no longer holds a position", async () => {
    await makeCalendarLink(member, now);
    const link = token((await calendarLink(member))!);
    const ics = (await calendarFeed(link, new Date("2027-07-02T09:00:00Z")))!;
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });

  it("is in Download my data and goes with a deletion request", async () => {
    expect((await exportMyData(member)).calendarLinkMadeAt).toEqual(now);
    await t.prisma.$transaction((tx) => erasePersonalData(tx, [1], now));
    expect(await t.prisma.calendarFeed.count()).toBe(0);
  });
});
