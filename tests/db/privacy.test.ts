import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/lib/access/policy";
import { Forbidden } from "@/lib/access/policy";
import { createSession } from "@/lib/auth/session";
import { listAuditEvents, recordAudit } from "@/lib/data/audit";
import { closePrivacyRequest, exportMyData, listPrivacyRequests, myOpenRequests, requestPrivacyAction } from "@/lib/data/privacy";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const MC = 182;
const rana: Actor = { personId: 42, standing: "current", grants: [{ tier: "MEMBER", officeId: 1001, function: "Marketing" }] };
const karim: Actor = { personId: 43, standing: "current", grants: [] };
const dpo: Actor = { personId: 7, standing: "current", grants: [{ tier: "DPO", officeId: MC, function: null }] };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({
    data: [
      { id: MC, name: "AIESEC in Lebanon", kind: "MC" },
      { id: 1001, name: "AIESEC in LAU", kind: "LC", parentId: MC },
    ],
  });
  await t.prisma.person.createMany({ data: [{ id: 42, fullName: "Rana Haddad" }, { id: 43, fullName: "Karim Nassar" }, { id: 7, fullName: "Data Officer" }] });
  await t.prisma.position.createMany({
    data: [
      { id: 1, personId: 42, officeId: 1001, title: "Team Member", function: "Marketing", startsOn: new Date("2026-08-01") },
      { id: 2, personId: 43, officeId: 1001, title: "Team Member", startsOn: new Date("2026-08-01") },
    ],
  });
  await t.prisma.personDetails.createMany({
    data: [
      { personId: 42, phone: "+96171234567", graduationYear: 2028, emergencyName: "Mona Haddad", memberFields: ["phone"] },
      { personId: 43, phone: "+96170000000", emergencyName: "Karim's sister" },
    ],
  });
  await createSession(t.prisma, 42);
  await createSession(t.prisma, 43);
  await recordAudit(t.prisma, { actorPersonId: 42, action: "auth.sign_in", meta: { standing: "current" } });
  await recordAudit(t.prisma, { actorPersonId: 43, action: "auth.sign_in", meta: { standing: "current" } });
});

afterAll(async () => {
  await t.stop();
});

describe("exportMyData", () => {
  it("returns everything held about the member and nothing about others", async () => {
    const data = await exportMyData(rana);
    expect(data.person).toMatchObject({ id: 42, fullName: "Rana Haddad" });
    expect(data.details).toMatchObject({ phone: "+96171234567", graduationYear: 2028, emergencyName: "Mona Haddad", memberFields: ["phone"] });
    expect(data.positions).toEqual([expect.objectContaining({ id: 1, office: { id: 1001, name: "AIESEC in LAU" } })]);
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0]).not.toHaveProperty("idHash");
    expect(data.activity.map((a) => a.action)).toEqual(["auth.sign_in"]);
    expect(JSON.stringify(data)).not.toContain("Karim");
  });

  it("records that an export happened", async () => {
    expect(await t.prisma.auditEvent.count({ where: { actorPersonId: 42, action: "privacy.export" } })).toBeGreaterThan(0);
  });
});

describe("privacy requests", () => {
  it("opens one request per kind and returns it when asked again", async () => {
    const first = await requestPrivacyAction(rana, "ERASURE");
    const again = await requestPrivacyAction(rana, "ERASURE");
    expect(again.id).toBe(first.id);
    expect(await t.prisma.auditEvent.count({ where: { action: "privacy.request", targetId: first.id } })).toBe(1);
  });

  it("shows members only their own open requests", async () => {
    expect(await myOpenRequests(rana)).toEqual([expect.objectContaining({ kind: "ERASURE" })]);
    expect(await myOpenRequests(karim)).toEqual([]);
  });

  it("shows the queue to the DPO only", async () => {
    await expect(listPrivacyRequests(karim)).rejects.toBeInstanceOf(Forbidden);
    const queue = await listPrivacyRequests(dpo);
    expect(queue).toEqual([expect.objectContaining({ kind: "ERASURE", person: { id: 42, fullName: "Rana Haddad" } })]);
  });

  it("lets the DPO close a request once", async () => {
    const [request] = await listPrivacyRequests(dpo);
    await expect(closePrivacyRequest(rana, request.id, "DONE")).rejects.toBeInstanceOf(Forbidden);
    expect(await closePrivacyRequest(dpo, request.id, "DONE")).toBe(true);
    expect(await closePrivacyRequest(dpo, request.id, "REJECTED")).toBe(false);
    expect(await listPrivacyRequests(dpo)).toEqual([]);
    expect(await listPrivacyRequests(dpo, "DONE")).toEqual([expect.objectContaining({ id: request.id })]);
    expect(await t.prisma.auditEvent.count({ where: { action: "privacy.close", targetId: request.id } })).toBe(1);
  });

  it("erases the person's data when an erasure request is done, keeping the role history", async () => {
    const rana42 = await t.prisma.person.findUniqueOrThrow({ where: { id: 42 } });
    expect(rana42.purgedAt).not.toBeNull();
    expect(await t.prisma.session.count({ where: { personId: 42 } })).toBe(0);
    expect(await t.prisma.personDetails.count({ where: { personId: 42 } })).toBe(0);
    expect(await t.prisma.position.count({ where: { personId: 42 } })).toBe(1);
  });

  it("leaves the data alone when a request is rejected", async () => {
    const request = await requestPrivacyAction(karim, "ERASURE");
    expect(await closePrivacyRequest(dpo, request.id, "REJECTED")).toBe(true);
    expect((await t.prisma.person.findUniqueOrThrow({ where: { id: 43 } })).purgedAt).toBeNull();
    expect(await t.prisma.session.count({ where: { personId: 43 } })).toBe(1);
    expect(await t.prisma.personDetails.count({ where: { personId: 43 } })).toBe(1);
  });
});

describe("listAuditEvents", () => {
  it("is for the DPO and platform admins, newest first, in pages", async () => {
    await expect(listAuditEvents(rana)).rejects.toBeInstanceOf(Forbidden);
    const events = await listAuditEvents(dpo);
    expect(events.length).toBeGreaterThan(2);
    expect(events[0].at >= events[events.length - 1].at).toBe(true);
    expect(events.find((e) => e.actorPersonId === 43)?.actorName).toBe("Karim Nassar");
    expect(await listAuditEvents(dpo, events[events.length - 1].at)).toEqual([]);
  });
});
