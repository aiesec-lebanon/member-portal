import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import type { JourneyKind } from "@/lib/generated/prisma/enums";
import { beirutDay } from "@/lib/format";
import { DEFAULT_TASKS } from "@/lib/onboarding/defaults";
import { type DatedPosition, dueOn, journeysToOpen, type Opening, stillLeaving } from "@/lib/onboarding/journeys";

type Tx = Prisma.TransactionClient;

const SETUP_LOCK = 4243;

// Gives a committee the default tasks the first time it needs them.
export async function ensureJourneySetup(tx: Tx, officeId: number, kind: JourneyKind) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK}::int, ${officeId}::int)`;
  const own = await tx.journeyTaskSetup.findMany({ where: { officeId, kind }, orderBy: { sortOrder: "asc" } });
  if (own.length > 0) return own;
  await tx.journeyTaskSetup.createMany({ data: DEFAULT_TASKS[kind].map((t, sortOrder) => ({ ...t, officeId, kind, sortOrder })) });
  return tx.journeyTaskSetup.findMany({ where: { officeId, kind }, orderBy: { sortOrder: "asc" } });
}

async function open(prisma: PrismaClient, o: Opening, today: Date, now: Date) {
  await prisma.$transaction(async (tx) => {
    const exists = await tx.journey.findUnique({ where: { personId_kind_startsOn: { personId: o.personId, kind: o.kind, startsOn: o.startsOn } } });
    if (exists) return;
    const setup = await ensureJourneySetup(tx, o.officeId, o.kind);
    if (o.kind === "OFFBOARDING") {
      await tx.journey.updateMany({ where: { personId: o.personId, kind: "ONBOARDING", closedAt: null }, data: { closedAt: now } });
    }
    await tx.journey.create({
      data: {
        ...o,
        tasks: {
          create: setup.map((t) => ({
            title: t.title,
            details: t.details,
            link: t.link,
            forWhom: t.forWhom,
            sortOrder: t.sortOrder,
            dueOn: dueOn(o.startsOn, today, t.dueDays),
          })),
        },
      },
    });
  });
}

// Opens checklists for newcomers and leavers, and closes them for leavers who came back.
export async function openJourneys(prisma: PrismaClient, now = new Date(), personIds?: number[]) {
  const today = beirutDay(now);
  const rows = await prisma.position.findMany({
    where: { person: { purgedAt: null }, ...(personIds ? { personId: { in: personIds } } : {}) },
    select: { personId: true, officeId: true, startsOn: true, endsOn: true, office: { select: { kind: true } } },
  });
  const positions: DatedPosition[] = rows.map(({ office, ...p }) => ({ ...p, officeKind: office.kind }));

  const openings = journeysToOpen(positions, today);
  const known = await prisma.journey.findMany({
    where: { personId: { in: openings.map((o) => o.personId) } },
    select: { personId: true, kind: true, startsOn: true },
  });
  const key = (j: Omit<Opening, "officeId">) => `${j.personId}|${j.kind}|${j.startsOn.getTime()}`;
  const seen = new Set(known.map(key));
  const fresh = openings.filter((o) => !seen.has(key(o)));
  for (const o of fresh) await open(prisma, o, today, now);

  const leaving = await prisma.journey.findMany({
    where: { kind: "OFFBOARDING", closedAt: null, ...(personIds ? { personId: { in: personIds } } : {}) },
    select: { id: true, personId: true, startsOn: true },
  });
  const back = leaving.filter((j) => !stillLeaving(j, positions.filter((p) => p.personId === j.personId))).map((j) => j.id);
  if (back.length) await prisma.journey.updateMany({ where: { id: { in: back } }, data: { closedAt: now } });
  return { journeysOpened: fresh.length, journeysClosed: back.length };
}
