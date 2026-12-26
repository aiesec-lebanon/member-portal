import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { PULSE_SCALE } from "@/lib/engagement/values";
import type { PrivacyRequestKind } from "@/lib/generated/prisma/enums";
import { erasePersonalData } from "@/lib/jobs/retention";

// Everything held about the signed-in person, for their own download.
export async function exportMyData(actor: Actor) {
  const id = actor.personId;
  const [person, details, positions, sessions, requests, activity, journeys, handovers, meetings, events, hours, away, recognition, letters, checkIns, pulses, goals, reviews, learning, plans, policies, concerns, calendar, bugs, usage, tours, clickup] = await Promise.all([
    db().person.findUnique({
      where: { id },
      select: { id: true, fullName: true, optOutOfStatistics: true, lastActiveAt: true, createdAt: true, updatedAt: true },
    }),
    db().personDetails.findUnique({
      where: { personId: id },
      select: {
        phone: true,
        email: true,
        birthday: true,
        university: { select: { title: true } },
        universityOther: true,
        fieldOfStudy: true,
        graduationYear: true,
        emergencyName: true,
        emergencyRelation: true,
        emergencyPhone: true,
        memberFields: true,
        checkedAt: true,
        updatedAt: true,
      },
    }),
    db().position.findMany({
      where: { personId: id },
      select: { id: true, title: true, roleName: true, function: true, status: true, startsOn: true, endsOn: true, office: { select: { id: true, name: true } } },
      orderBy: { startsOn: "desc" },
    }),
    db().session.findMany({
      where: { personId: id },
      select: { createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true },
      orderBy: { createdAt: "desc" },
    }),
    db().privacyRequest.findMany({ where: { personId: id }, select: { kind: true, status: true, createdAt: true, closedAt: true } }),
    db().auditEvent.findMany({
      where: { OR: [{ actorPersonId: id }, { targetType: "person", targetId: String(id) }] },
      select: { action: true, at: true },
      orderBy: { at: "desc" },
    }),
    db().journey.findMany({
      where: { personId: id },
      select: {
        kind: true,
        startsOn: true,
        closedAt: true,
        tasks: { select: { title: true, dueOn: true, doneAt: true }, orderBy: { sortOrder: "asc" } },
        survey: { select: { reason: true, recommend: true, comment: true, savedAt: true } },
      },
    }),
    db().handover.findMany({ where: { position: { personId: id } }, select: { positionId: true, body: true, updatedAt: true } }),
    db().meetingInvite.findMany({
      where: { personId: id },
      select: { mark: true, markedAt: true, meeting: { select: { title: true, kind: true, startsAt: true, endsAt: true, cancelledAt: true } } },
      orderBy: { meeting: { startsAt: "desc" } },
    }),
    db().eventAttendee.findMany({
      where: { personId: id },
      select: { part: true, markedAt: true, event: { select: { title: true, kind: true, startsAt: true, endsAt: true, cancelledAt: true } } },
      orderBy: { event: { startsAt: "desc" } },
    }),
    db().hourLog.findMany({
      where: { personId: id },
      select: { workedOn: true, minutes: true, what: true, category: true, status: true, note: true, decidedAt: true, createdAt: true, taskId: true },
      orderBy: { workedOn: "desc" },
    }),
    db().awayPeriod.findMany({ where: { personId: id }, select: { startsOn: true, endsOn: true, reason: true, note: true, createdAt: true }, orderBy: { startsOn: "desc" } }),
    db().recognition.findMany({
      where: { OR: [{ giverId: id }, { receiverId: id }] },
      select: { value: true, message: true, createdAt: true, giver: { select: { fullName: true } }, receiver: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db().letter.findMany({ where: { personId: id }, select: { code: true, issuedAt: true, snapshot: true }, orderBy: { issuedAt: "desc" } }),
    db().checkIn.findMany({ where: { personId: id }, select: { note: true, createdAt: true, by: { select: { fullName: true } } }, orderBy: { createdAt: "desc" } }),
    db().pulseResponder.findMany({
      where: { personId: id },
      select: { pulse: { select: { opensAt: true, closesAt: true, office: { select: { name: true } }, answers: { where: { personId: id }, select: { score: true, comment: true } } } } },
    }),
    db().goal.findMany({
      where: { personId: id },
      select: { term: true, title: true, measure: true, dueOn: true, status: true, note: true, createdAt: true, by: { select: { fullName: true } } },
      orderBy: [{ term: "desc" }, { createdAt: "asc" }],
    }),
    db().review.findMany({
      where: { personId: id },
      select: {
        term: true,
        kind: true,
        startedAt: true,
        discussedAt: true,
        office: { select: { name: true } },
        parts: {
          select: { side: true, wentWell: true, workOn: true, nextSteps: true, activatingLeadership: true, demonstratingIntegrity: true, enjoyingParticipation: true, livingDiversity: true, strivingForExcellence: true, actingSustainably: true, updatedAt: true, author: { select: { fullName: true } } },
        },
      },
      orderBy: { startedAt: "desc" },
    }),
    db().learning.findMany({ where: { personId: id }, select: { kind: true, title: true, organiser: true, on: true, link: true, takeaway: true, createdAt: true }, orderBy: { on: "desc" } }),
    db().nextTermPlan.findMany({ where: { personId: id }, select: { term: true, aim: true, function: true, why: true, updatedAt: true }, orderBy: { term: "desc" } }),
    db().policyAcceptance.findMany({ where: { personId: id }, select: { version: true, acceptedAt: true, policy: { select: { title: true } } }, orderBy: { acceptedAt: "desc" } }),
    // Concerns they sent by name, as sent. What a case says about someone comes through the data protection officer.
    db().case.findMany({ where: { reporterId: id }, select: { kind: true, what: true, happenedOn: true, involved: true, raisedOn: true, status: true }, orderBy: { raisedOn: "desc" } }),
    db().calendarFeed.findUnique({ where: { personId: id }, select: { createdAt: true } }),
    db().bugReport.findMany({
      where: { reporterId: id },
      select: { what: true, page: true, browser: true, status: true, createdAt: true, image: { select: { bytes: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db().usageDay.findMany({ where: { personId: id }, select: { day: true, feature: true, views: true }, orderBy: [{ day: "desc" }, { feature: "asc" }] }),
    db().tourSeen.findMany({ where: { personId: id }, select: { tour: true, seenAt: true }, orderBy: { seenAt: "asc" } }),
    db().clickUpUser.findMany({
      where: { personId: id },
      select: { email: true, username: true, linked: true, tasks: { select: { minutes: true, task: { select: { id: true, name: true, status: true, dueOn: true, doneOn: true } } } } },
    }),
  ]);
  await recordAudit(db(), { actorPersonId: id, action: "privacy.export" });
  return {
    generatedAt: new Date().toISOString(),
    person,
    details,
    positions,
    sessions,
    privacyRequests: requests,
    activity,
    checklists: journeys,
    handovers,
    meetings,
    events: events.map(({ event, ...e }) => ({ ...event, ...e })),
    hours,
    away,
    recognition,
    letters,
    checkIns,
    pulsesAnswered: pulses.map(({ pulse: { answers, ...p } }) => ({ ...p, answer: answers[0] ? PULSE_SCALE[answers[0].score - 1] : null, comment: answers[0]?.comment ?? null })),
    goals,
    reviews,
    learning,
    nextTermPlans: plans,
    policiesAccepted: policies,
    concernsRaised: concerns,
    calendarLinkMadeAt: calendar?.createdAt ?? null,
    problemsReported: bugs.map(({ image, ...b }) => ({ ...b, screenshot: image ? `data:image/webp;base64,${Buffer.from(image.bytes).toString("base64")}` : null })),
    portalUse: usage.map((u) => ({ ...u, day: u.day.toISOString().slice(0, 10) })),
    pageTours: tours,
    clickUp: clickup.map((u) => ({
      email: u.email,
      username: u.username,
      linkedBy: u.linked ? "an admin" : "your profile email",
      tasks: u.tasks.map((a) => ({ ...a.task, hoursSetByLeader: a.minutes === null ? null : a.minutes / 60 })),
    })),
  };
}

// One open request per kind; asking again returns the open one.
export async function requestPrivacyAction(actor: Actor, kind: PrivacyRequestKind) {
  return db().$transaction(async (tx) => {
    const open = await tx.privacyRequest.findFirst({ where: { personId: actor.personId, kind, status: "OPEN" } });
    if (open) return open;
    const created = await tx.privacyRequest.create({ data: { personId: actor.personId, kind } });
    await recordAudit(tx, { actorPersonId: actor.personId, action: "privacy.request", targetType: "privacy_request", targetId: created.id, meta: { kind } });
    return created;
  });
}

export async function myOpenRequests(actor: Actor) {
  return db().privacyRequest.findMany({
    where: { personId: actor.personId, status: "OPEN" },
    select: { id: true, kind: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function listPrivacyRequests(actor: Actor, status: "OPEN" | "DONE" | "REJECTED" = "OPEN") {
  authorize(actor, { action: "privacy.manage" });
  return db().privacyRequest.findMany({
    where: { status },
    include: { person: { select: { id: true, fullName: true } } },
    orderBy: status === "OPEN" ? { createdAt: "asc" } : { closedAt: "desc" },
    take: 100,
  });
}

// Completing an erasure request erases the person's data in the same step.
export async function closePrivacyRequest(actor: Actor, id: string, outcome: "DONE" | "REJECTED", now = new Date()) {
  authorize(actor, { action: "privacy.manage" });
  return db().$transaction(async (tx) => {
    const request = await tx.privacyRequest.findUnique({ where: { id }, select: { personId: true, kind: true } });
    const { count } = await tx.privacyRequest.updateMany({ where: { id, status: "OPEN" }, data: { status: outcome, closedAt: now } });
    if (count !== 1 || !request) return false;
    if (outcome === "DONE" && request.kind === "ERASURE") await erasePersonalData(tx, [request.personId], now);
    await recordAudit(tx, { actorPersonId: actor.personId, action: "privacy.close", targetType: "privacy_request", targetId: id, meta: { outcome } });
    return true;
  });
}
