import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { defaultRightRows } from "@/lib/access/defaults";
import { MC_OFFICE_ID } from "@/lib/access/offices";
import { heldRoles } from "@/lib/access/rights";
import { type Grant, resolveAccess } from "@/lib/access/roles";

import { testDatabase } from "../db";

let t: Awaited<ReturnType<typeof testDatabase>>;

beforeAll(async () => {
  t = await testDatabase();
});

afterAll(async () => {
  await t.stop();
});

describe("database schema", () => {
  it("has row level security on every table", async () => {
    const { rows } = await t.pg.query<{ relname: string; relrowsecurity: boolean }>(
      "SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'",
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
  });

  it("starts with a rule for each GIS leadership role, MC managers and the IM", async () => {
    const rules = await t.prisma.roleRule.findMany({ select: { roleName: true, titleContains: true, tier: true } });
    expect(rules.map((r) => `${r.roleName ?? r.titleContains}:${r.tier}`).sort()).toEqual([
      "LCP:LCP",
      "LCVP:LCVP",
      "MCM IM:DPO",
      "MCM IM:PLATFORM_ADMIN",
      "MCM:MCVP",
      "MCM:MCVP",
      "MCP:MCVP",
      "MCVP IM:DPO",
      "MCVP IM:PLATFORM_ADMIN",
      "MCVP:MCVP",
      "TL:TEAM_LEADER",
    ]);
  });

  it("gives an MC manager the role of the MCVP of the same function", async () => {
    const rules = await t.prisma.roleRule.findMany();
    const mc = (roleName: string | null, title: string, fn: string) =>
      resolveAccess([{ officeId: MC_OFFICE_ID, officeKind: "MC", title, roleName, function: fn, status: "active", startsOn: null, endsOn: null }], rules, new Date()).grants;
    const role = (grants: Grant[]) => heldRoles(grants).map((h) => h.role);
    expect(role(mc("MCM", "MCM Member Experience", "Member Experience"))).toEqual(role(mc("MCVP", "MCVP Member Experience", "Member Experience")));
    expect(role(mc("MCM", "MCM Member Experience", "Member Experience"))).toEqual(["mcvp_mxp"]);
    expect(role(mc(null, "MCM Marketing", "Marketing"))).toEqual(["mcvp_other"]);
    for (const im of [mc("MCM", "MCM IM", "Information Management"), mc("MCVP", "MCVP IM", "Information Management")]) {
      expect(role(im)).toEqual(["mcm_im"]);
      expect(im.map((g) => g.tier)).toEqual(expect.arrayContaining(["MCVP", "PLATFORM_ADMIN", "DPO"]));
    }
  });

  it("seeds the default rights the role guides describe", async () => {
    const { rows } = await t.pg.query<{ role: string; right: string }>('SELECT "role", "right" FROM "access_rights"');
    const key = (r: { role: string; right: string }) => `${r.role}:${r.right}`;
    expect(rows.map(key).sort()).toEqual(defaultRightRows().map(key).sort());
  });

  it("starts the public site with the approved copy and no member quotes", async () => {
    const items = await t.prisma.contentItem.groupBy({ by: ["section"], _count: true, orderBy: { section: "asc" } });
    expect(Object.fromEntries(items.map((i) => [i.section, i._count]))).toEqual({ STAT: 4, ACTIVITY: 3, PATH_STEP: 5, EVENT: 3, FAQ: 4, UNIVERSITY: 2 });
    expect(await t.prisma.testimonial.count()).toBe(0);
  });

  it("refuses to show a member quote without consent on file", async () => {
    const quote = { quote: "It changed how I lead.", displayName: "Rana A.", role: "Team leader" };
    await expect(t.prisma.testimonial.create({ data: { ...quote, visible: true } })).rejects.toThrow();
    await expect(t.prisma.testimonial.create({ data: { ...quote, visible: true, consentGivenOn: new Date("2026-12-01") } })).rejects.toThrow();
    const shown = await t.prisma.testimonial.create({
      data: { ...quote, visible: true, consentGivenOn: new Date("2026-12-01"), consentVersion: "2026-12" },
    });
    expect(shown.visible).toBe(true);
    await t.prisma.testimonial.delete({ where: { id: shown.id } });
  });

  it("stores a member's position in an office tree", async () => {
    await t.prisma.office.create({ data: { id: 182, name: "AIESEC in Lebanon", kind: "MC" } });
    await t.prisma.office.create({ data: { id: 1001, name: "AIESEC in LAU", kind: "LC", parentId: 182 } });
    await t.prisma.person.create({ data: { id: 4410286, fullName: "Test Member" } });
    await t.prisma.position.create({
      data: { id: 1, personId: 4410286, officeId: 1001, title: "LCVP Talent Management", startsOn: new Date("2026-08-01") },
    });

    const person = await t.prisma.person.findUniqueOrThrow({
      where: { id: 4410286 },
      include: { positions: { include: { office: { include: { parent: true } } } } },
    });
    expect(person.positions[0].office.parent?.id).toBe(182);
  });

  it("starts with the approved rights for each role", async () => {
    const rights = await t.prisma.accessRight.findMany({ orderBy: [{ role: "asc" }, { right: "asc" }] });
    const byRole = Object.groupBy(rights, (r) => r.role);
    expect(Object.fromEntries(Object.entries(byRole).map(([role, rows]) => [role, rows!.map((r) => r.right).join(" ")]))).toEqual({
      lcp: "announce attendance cases checkin event_attendance events interview meet move onboard onboard_setup policies reports review see setup talent targets",
      lcvp_mxp: "announce attendance cases checkin event_attendance events interview meet move onboard onboard_setup policies reports review see setup talent",
      lcvp_other: "announce events interview meet reports",
      mcm_im: "admin announce events interview meet reports",
      mcp: "admin announce attendance cases checkin event_attendance events interview meet move onboard onboard_setup policies reports review rounds see setup talent targets",
      mcvp_mxp: "admin announce attendance cases checkin event_attendance events interview meet move onboard onboard_setup policies reports review rounds see setup talent targets",
      mcvp_other: "announce events interview meet reports",
      member_mxp: "interview onboard see",
      tl_mxp: "announce attendance checkin interview meet move onboard see",
      tl_other: "announce interview meet",
    });
  });

  it("refuses national rights for LC roles, unknown rights and scores off the 1 to 4 scale", async () => {
    await expect(t.prisma.accessRight.create({ data: { role: "lcp", right: "admin" } })).rejects.toThrow();
    await expect(t.prisma.accessRight.create({ data: { role: "lcp", right: "delete" } })).rejects.toThrow();
    const round = t.prisma.recruitmentRound.create({ data: { name: "Late", opensOn: new Date("2027-03-01"), closesOn: new Date("2027-02-01") } });
    await expect(round).rejects.toThrow();
    await t.pg.exec(`INSERT INTO offices (id, name, kind, updated_at) VALUES (9001, 'AIESEC in Test', 'LC', now())`);
    const step = t.prisma.recruitmentStep.create({ data: { officeId: 9001, kind: "STEP", name: "Call", sortOrder: 1, task: "Not a task step" } });
    await expect(step).rejects.toThrow();
    const criterion = await t.prisma.recruitmentCriterion.create({ data: { officeId: 9001, name: "Ownership", sortOrder: 0 } });
    await t.prisma.person.create({ data: { id: 501, fullName: "Interviewer" } });
    const application = await t.prisma.application.create({
      data: { responseId: "r-schema", fullName: "Applicant", submittedAt: new Date(), officeId: 9001 },
    });
    const interview = await t.prisma.interview.create({ data: { applicationId: application.id, personId: 501 } });
    await expect(t.prisma.interviewScore.create({ data: { interviewId: interview.id, criterionId: criterion.id, score: 5 } })).rejects.toThrow();
    await t.prisma.application.delete({ where: { id: application.id } });
    expect(await t.prisma.interview.count()).toBe(0);
    await t.prisma.person.delete({ where: { id: 501 } });
    await t.pg.exec(`DELETE FROM offices WHERE id = 9001`);
  });

  it("refuses a checklist buddy who is the newcomer, a score off 0 to 10 and unsafe task links", async () => {
    await t.pg.exec(`INSERT INTO offices (id, name, kind, updated_at) VALUES (9002, 'AIESEC in Test', 'LC', now())`);
    await t.prisma.person.create({ data: { id: 502, fullName: "Newcomer" } });
    const own = t.prisma.journey.create({ data: { personId: 502, officeId: 9002, kind: "ONBOARDING", startsOn: new Date("2026-12-01"), buddyId: 502 } });
    await expect(own).rejects.toThrow();
    const journey = await t.prisma.journey.create({ data: { personId: 502, officeId: 9002, kind: "OFFBOARDING", startsOn: new Date("2026-12-01") } });
    await expect(t.prisma.exitSurvey.create({ data: { journeyId: journey.id, reason: "WORK", recommend: 11 } })).rejects.toThrow();
    const task = (link: string) => t.prisma.journeyTaskSetup.create({ data: { officeId: 9002, kind: "ONBOARDING", title: "Read", link, forWhom: "MEMBER", dueDays: 3, sortOrder: 0 } });
    await expect(task("javascript:alert(1)")).rejects.toThrow();
    await expect(task("http://example.org")).rejects.toThrow();
    await task("/app/handover");
    await t.prisma.person.delete({ where: { id: 502 } });
    expect(await t.prisma.exitSurvey.count()).toBe(0);
    await t.pg.exec(`DELETE FROM journey_task_setups WHERE office_id = 9002; DELETE FROM offices WHERE id = 9002`);
  });

  it("refuses meetings that end before they start, odd hour amounts and away days that end first", async () => {
    await t.pg.exec(`INSERT INTO offices (id, name, kind, updated_at) VALUES (9003, 'AIESEC in Test', 'LC', now())`);
    await t.prisma.person.create({ data: { id: 503, fullName: "Member" } });
    const meeting = (startsAt: string, endsAt: string, link: string | null = null) =>
      t.prisma.meeting.create({ data: { officeId: 9003, audience: "ALL", kind: "TEAM", title: "Weekly", startsAt: new Date(startsAt), endsAt: new Date(endsAt), link } });
    await expect(meeting("2026-12-17T16:00:00Z", "2026-12-17T15:00:00Z")).rejects.toThrow();
    await expect(meeting("2026-12-17T16:00:00Z", "2026-12-17T17:00:00Z", "http://meet.example.org")).rejects.toThrow();
    await expect(t.prisma.meeting.create({ data: { officeId: 9003, audience: "TEAM", kind: "TEAM", title: "Weekly", startsAt: new Date("2026-12-17T16:00:00Z"), endsAt: new Date("2026-12-17T17:00:00Z") } })).rejects.toThrow();
    const hours = (minutes: number) => t.prisma.hourLog.create({ data: { personId: 503, officeId: 9003, workedOn: new Date("2026-12-10"), minutes, what: "Calls", category: "PROJECT" } });
    await expect(hours(0)).rejects.toThrow();
    await expect(hours(12001)).rejects.toThrow();
    await expect(t.prisma.hourLog.create({ data: { personId: 503, officeId: 9003, workedOn: new Date("2026-12-10"), minutes: 60, what: "Calls", category: "PROJECT", status: "CONFIRMED" } })).rejects.toThrow();
    const away = t.prisma.awayPeriod.create({ data: { personId: 503, startsOn: new Date("2026-12-20"), endsOn: new Date("2026-12-19"), reason: "EXAMS" } });
    await expect(away).rejects.toThrow();
    await hours(90);
    await t.prisma.person.delete({ where: { id: 503 } });
    expect(await t.prisma.hourLog.count()).toBe(0);
    await t.pg.exec(`DELETE FROM offices WHERE id = 9003`);
  });

  it("refuses events that end first, run past 14 days or link without https", async () => {
    await t.pg.exec(`INSERT INTO offices (id, name, kind, updated_at) VALUES (9008, 'AIESEC in Test', 'LC', now())`);
    const event = (startsAt: string, endsAt: string, link: string | null = null) =>
      t.prisma.event.create({ data: { officeId: 9008, kind: "SOCIAL", title: "Social", startsAt: new Date(startsAt), endsAt: new Date(endsAt), link } });
    await expect(event("2026-12-17T16:00:00Z", "2026-12-17T15:00:00Z")).rejects.toThrow();
    await expect(event("2026-12-17T16:00:00Z", "2026-12-31T17:00:00Z")).rejects.toThrow();
    await expect(event("2026-12-17T16:00:00Z", "2026-12-17T18:00:00Z", "http://meet.example.org")).rejects.toThrow();
    await event("2026-12-17T16:00:00Z", "2026-12-20T16:00:00Z");
    await t.pg.exec(`DELETE FROM events; DELETE FROM offices WHERE id = 9008`);
  });

  it("refuses self-recognition, odd letter codes, long pulses and scores off the 1 to 5 scale", async () => {
    await t.pg.exec(`INSERT INTO offices (id, name, kind, updated_at) VALUES (9004, 'AIESEC in Test', 'LC', now())`);
    await t.prisma.person.createMany({ data: [{ id: 504, fullName: "Giver" }, { id: 505, fullName: "Receiver" }] });
    const recognise = (giverId: number, receiverId: number) =>
      t.prisma.recognition.create({ data: { giverId, receiverId, officeId: 9004, value: "LIVING_DIVERSITY", message: "Thank you" } });
    await expect(recognise(504, 504)).rejects.toThrow();
    await recognise(504, 505);
    await expect(t.prisma.letter.create({ data: { code: "short", personId: 505, snapshot: {} } })).rejects.toThrow();
    const opensAt = new Date("2026-12-14T10:00:00Z");
    const pulse = (days: number) => t.prisma.pulse.create({ data: { officeId: 9004, opensAt, closesAt: new Date(opensAt.getTime() + days * 86_400_000) } });
    await expect(pulse(15)).rejects.toThrow();
    const { id } = await pulse(7);
    await expect(t.prisma.pulseAnswer.create({ data: { pulseId: id, score: 6 } })).rejects.toThrow();
    const announce = t.prisma.announcement.create({ data: { officeId: 9004, audience: "TEAM", title: "News", body: "Hello", endsOn: new Date("2026-12-28") } });
    await expect(announce).rejects.toThrow();
    await t.prisma.person.delete({ where: { id: 505 } });
    expect(await t.prisma.recognition.count()).toBe(0);
    await t.pg.exec(`DELETE FROM pulses WHERE office_id = 9004; DELETE FROM people WHERE id = 504; DELETE FROM offices WHERE id = 9004`);
  });

  it("removes sessions and positions with the person", async () => {
    await t.prisma.session.create({ data: { idHash: "h1", personId: 4410286, expiresAt: new Date(Date.now() + 3600_000) } });
    await t.prisma.person.delete({ where: { id: 4410286 } });
    expect(await t.prisma.session.count()).toBe(0);
    expect(await t.prisma.position.count()).toBe(0);
  });
});
