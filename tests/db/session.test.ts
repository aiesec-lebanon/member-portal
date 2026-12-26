import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createSession, findSession, hashToken, revokePersonSessions, revokeSession, SESSION_TTL_MS } from "@/lib/auth/session";

import { testDatabase } from "../db";

let t: Awaited<ReturnType<typeof testDatabase>>;
const start = new Date("2026-12-11T08:00:00Z");
const later = (ms: number) => new Date(start.getTime() + ms);
const MINUTE = 60_000;

beforeAll(async () => {
  t = await testDatabase();
  await t.prisma.person.createMany({ data: [{ id: 1, fullName: "A" }, { id: 2, fullName: "B" }] });
});

afterAll(async () => {
  await t.stop();
});

describe("sessions", () => {
  it("stores only the token's hash", async () => {
    const { token } = await createSession(t.prisma, 1, start);
    const row = await t.prisma.session.findUniqueOrThrow({ where: { idHash: hashToken(token) } });
    expect(row.idHash).not.toContain(token);
    expect(await t.prisma.session.count({ where: { idHash: token } })).toBe(0);
  });

  it("finds a live session and reports how long it was idle", async () => {
    const { token } = await createSession(t.prisma, 1, start);
    expect(await findSession(t.prisma, token, later(45 * MINUTE))).toMatchObject({ personId: 1, idleMs: 45 * MINUTE });
    expect((await findSession(t.prisma, token, later(46 * MINUTE)))?.idleMs).toBe(MINUTE);
  });

  it("ends after 12 hours however active", async () => {
    const { token } = await createSession(t.prisma, 1, start);
    expect(await findSession(t.prisma, token, later(SESSION_TTL_MS - 1))).not.toBeNull();
    expect(await findSession(t.prisma, token, later(SESSION_TTL_MS))).toBeNull();
  });

  it("rejects unknown, missing and revoked tokens", async () => {
    const { token } = await createSession(t.prisma, 1, start);
    await revokeSession(t.prisma, token, start);
    expect(await findSession(t.prisma, token, start)).toBeNull();
    expect(await findSession(t.prisma, "not-a-token", start)).toBeNull();
    expect(await findSession(t.prisma, undefined, start)).toBeNull();
  });

  it("revokes every session of the given people", async () => {
    const a = await createSession(t.prisma, 2, start);
    const b = await createSession(t.prisma, 2, start);
    expect(await revokePersonSessions(t.prisma, [2], start)).toBe(2);
    expect(await findSession(t.prisma, a.token, start)).toBeNull();
    expect(await findSession(t.prisma, b.token, start)).toBeNull();
  });
});
