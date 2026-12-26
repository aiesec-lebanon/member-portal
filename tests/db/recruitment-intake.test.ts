import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { receiveApplication } from "@/lib/data/recruitment/intake";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { ReceivedApplication } from "@/lib/recruitment/form";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.pg.exec(`INSERT INTO offices (id, name, kind, parent_id, updated_at) VALUES
    (182, 'AIESEC in Lebanon', 'MC', NULL, now()), (1001, 'LAU', 'LC', 182, now()), (1002, 'AIESEC in AUB', 'LC', 182, now())`);
  await t.prisma.recruitmentRound.createMany({
    data: [
      { name: "Fall 2026", opensOn: new Date("2026-10-20"), closesOn: new Date("2026-11-20") },
      { name: "Spring 2027", opensOn: new Date("2027-02-01"), closesOn: new Date("2027-03-01") },
    ],
  });
});

afterAll(async () => {
  await t.stop();
});

const application = (overrides: Partial<ReceivedApplication> = {}): ReceivedApplication => ({
  responseId: crypto.randomUUID(),
  submittedAt: new Date("2026-11-19T20:14:00Z"),
  fullName: "Lea Haddad",
  email: "lea@example.com",
  phone: null,
  birthday: null,
  university: "Lebanese American University",
  fieldOfStudy: null,
  area: "Marketing",
  motivation: null,
  cvUrl: null,
  keep: false,
  otherAnswers: [{ label: "How did you hear about us?", value: "Instagram" }],
  ...overrides,
});

describe("receiveApplication", () => {
  it("routes by the university's short name, joins the open round and starts at Applied", async () => {
    const input = application();
    expect(await receiveApplication(input)).toBe("created");
    const stored = await t.prisma.application.findUniqueOrThrow({
      where: { responseId: input.responseId },
      include: { round: true, step: true, moves: true },
    });
    expect(stored).toMatchObject({ officeId: 1001, round: { name: "Fall 2026" }, step: { kind: "APPLIED", name: "Applied" }, outcome: null });
    expect(stored.otherAnswers).toEqual([{ label: "How did you hear about us?", value: "Instagram" }]);
    expect(stored.moves).toHaveLength(1);
    expect(await t.prisma.auditEvent.count({ where: { action: "recruitment.receive", targetId: stored.id } })).toBe(1);
  });

  it("gives a new LC its default steps and criteria once, even when two applications arrive together", async () => {
    const both = await Promise.all([
      receiveApplication(application({ university: "American University of Beirut" })),
      receiveApplication(application({ university: "American University of Beirut" })),
    ]);
    expect(both).toEqual(["created", "created"]);
    const steps = await t.prisma.recruitmentStep.findMany({ where: { officeId: 1002 }, orderBy: { sortOrder: "asc" } });
    expect(steps.map((s) => `${s.name}${s.enabled ? "" : " (off)"}`)).toEqual(["Applied", "Task (off)", "Interviewed", "Decision"]);
    expect(await t.prisma.recruitmentCriterion.count({ where: { officeId: 1002 } })).toBe(8);
  });

  it("stores a response only once when AIESEC Forms sends it again", async () => {
    const input = application();
    expect(await receiveApplication(input)).toBe("created");
    expect(await receiveApplication(input)).toBe("duplicate");
    expect(await t.prisma.application.count({ where: { responseId: input.responseId } })).toBe(1);
  });

  it("keeps an application no LC matches, for the MC to place", async () => {
    const input = application({ university: "Somewhere Else" });
    await receiveApplication(input);
    expect(await t.prisma.application.findUniqueOrThrow({ where: { responseId: input.responseId } })).toMatchObject({ officeId: null, stepId: null });
  });

  it("puts an application sent before any round has opened in the next one", async () => {
    await t.prisma.recruitmentRound.deleteMany({ where: { name: "Fall 2026", applications: { none: {} } } });
    const early = application({ submittedAt: new Date("2026-09-01T10:00:00Z") });
    await receiveApplication(early);
    const stored = await t.prisma.application.findUniqueOrThrow({ where: { responseId: early.responseId }, include: { round: true } });
    expect(stored.round?.name).toBe("Fall 2026");
  });
});
