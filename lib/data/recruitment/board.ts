import "server-only";

import { type Actor, authorize, can } from "@/lib/access/policy";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { Outcome } from "@/lib/generated/prisma/enums";
import { DEFAULT_STEPS, OUTCOMES } from "@/lib/recruitment/defaults";
import { roundFor } from "@/lib/recruitment/rounds";

export type RoundOption = { id: string; name: string; opensOn: Date; closesOn: Date };

export async function listRounds(): Promise<RoundOption[]> {
  return db().recruitmentRound.findMany({ select: { id: true, name: true, opensOn: true, closesOn: true }, orderBy: { opensOn: "desc" } });
}

// The round a page shows: the one asked for, else the current one. Null means applications that came before any round.
export function pickRound(rounds: RoundOption[], asked: string | undefined, now: Date): RoundOption | null {
  return rounds.find((r) => r.id === asked) ?? roundFor(rounds, now);
}

const roundWhere = (round: RoundOption | null) => ({ roundId: round?.id ?? null });

async function twiceIn(round: RoundOption | null): Promise<Set<string>> {
  const groups = await db().application.groupBy({
    by: ["email"],
    where: { ...roundWhere(round), email: { not: null } },
    having: { email: { _count: { gt: 1 } } },
  });
  return new Set(groups.map((g) => g.email!));
}

export type BoardView = { step: string } | { outcome: Outcome } | { kept: true } | { search: string };

export type ApplicantRow = {
  id: string;
  fullName: string;
  area: string | null;
  submittedAt: Date;
  hasCv: boolean;
  twice: boolean;
  keptFrom: string | null;
};

const rowSelect = { id: true, fullName: true, area: true, submittedAt: true, cvUrl: true, email: true, keptFrom: { select: { name: true } } } as const;

function toRow(a: { id: string; fullName: string; area: string | null; submittedAt: Date; cvUrl: string | null; email: string | null; keptFrom: { name: string } | null }, twice: Set<string>): ApplicantRow {
  return { id: a.id, fullName: a.fullName, area: a.area, submittedAt: a.submittedAt, hasCv: Boolean(a.cvUrl), twice: Boolean(a.email && twice.has(a.email)), keptFrom: a.keptFrom?.name ?? null };
}

export function parseView(params: { step?: string; outcome?: string; kept?: string; q?: string }): BoardView | null {
  if (params.q?.trim()) return { search: params.q.trim().slice(0, 100) };
  if (params.kept) return { kept: true };
  const outcome = OUTCOMES.find((o) => o.key === params.outcome);
  if (outcome) return { outcome: outcome.key };
  return params.step ? { step: params.step } : null;
}

// One LC's applicants for one round, a step or outcome at a time.
export async function getLcBoard(actor: Actor, officeId: number, round: RoundOption | null, asked: BoardView | null) {
  authorize(actor, { action: "recruit.see", officeId });
  const office = await db().office.findUniqueOrThrow({ where: { id: officeId }, select: { id: true, name: true, kind: true } });
  const steps = await db().recruitmentStep.findMany({ where: { officeId, enabled: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, kind: true } });
  const inRound = { officeId, ...roundWhere(round) };
  const [byStep, byOutcome, twice] = await Promise.all([
    db().application.groupBy({ by: ["stepId"], where: { ...inRound, outcome: null }, _count: true }),
    db().application.groupBy({ by: ["outcome"], where: { ...inRound, outcome: { not: null } }, _count: true }),
    twiceIn(round),
  ]);
  const keptWhere = { officeId, outcome: "NOT_SELECTED" as const, keep: true, NOT: { roundId: round?.id ?? null } };
  const keptRounds = await db().application.groupBy({ by: ["roundId"], where: keptWhere, _count: true });

  const view: BoardView = asked && (!("step" in asked) || steps.some((s) => s.id === asked.step)) ? asked : { step: steps[0]?.id ?? "" };
  const where =
    "search" in view
      ? {
          ...inRound,
          OR: [{ fullName: { contains: view.search, mode: "insensitive" as const } }, { email: { contains: view.search, mode: "insensitive" as const } }],
        }
      : "kept" in view
        ? keptWhere
        : "outcome" in view
          ? { ...inRound, outcome: view.outcome }
          : { ...inRound, outcome: null, stepId: view.step };
  const applicants = await db().application.findMany({ where, select: rowSelect, orderBy: { submittedAt: "desc" }, take: 500 });
  const keptCount = keptRounds.reduce((n, r) => n + r._count, 0);
  const keptFrom =
    keptRounds.length === 1 && keptRounds[0].roundId
      ? (await db().recruitmentRound.findUnique({ where: { id: keptRounds[0].roundId }, select: { name: true } }))?.name ?? null
      : null;

  return {
    office: { id: office.id, label: officeLabel(office) },
    steps: steps.map((s) => ({ ...s, count: byStep.find((b) => b.stepId === s.id)?._count ?? 0 })),
    outcomes: OUTCOMES.map((o) => ({ ...o, count: byOutcome.find((b) => b.outcome === o.key)?._count ?? 0 })),
    view,
    applicants: applicants.map((a) => toRow(a, twice)),
    kept: { count: keptCount, from: keptFrom },
    canMove: can(actor, { action: "recruit.move", officeId }),
    canSetup: can(actor, { action: "recruit.setup", officeId }),
  };
}

const key = (name: string) => name.trim().toLowerCase();

// Every LC side by side. Columns are the step names LCs use; a dash where an LC has no such step.
export async function getNationalBoard(actor: Actor, round: RoundOption | null) {
  authorize(actor, { action: "recruit.see", officeId: null });
  const [offices, steps, counts] = await Promise.all([
    db().office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true } }),
    db().recruitmentStep.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" }, select: { id: true, officeId: true, name: true, kind: true } }),
    db().application.groupBy({ by: ["officeId", "stepId", "outcome"], where: roundWhere(round), _count: true }),
  ]);
  const stepsOf = (officeId: number) => {
    const own = steps.filter((s) => s.officeId === officeId);
    return own.length ? own : DEFAULT_STEPS.filter((s) => s.enabled).map((s) => ({ id: null, officeId, name: s.name, kind: s.kind }));
  };

  const middle: string[] = [];
  const names = new Map<string, string>();
  for (const office of offices) {
    for (const s of stepsOf(office.id)) {
      names.set(key(s.name), names.get(key(s.name)) ?? s.name);
      if (s.kind !== "APPLIED" && s.kind !== "DECISION" && !middle.includes(key(s.name))) middle.push(key(s.name));
    }
  }
  const columns = [
    { key: "applied", label: "Applied", kind: "APPLIED" as const },
    ...middle.map((k) => ({ key: k, label: names.get(k)!, kind: "STEP" as const })),
    { key: "decision", label: "Decision", kind: "DECISION" as const },
  ];

  const count = (where: (c: (typeof counts)[number]) => boolean) => counts.filter(where).reduce((n, c) => n + c._count, 0);
  const rows = offices
    .map((office) => {
      const own = stepsOf(office.id);
      const cells = columns.map((col) => {
        const step = own.find((s) => (col.kind === "STEP" ? s.kind !== "APPLIED" && s.kind !== "DECISION" && key(s.name) === col.key : s.kind === col.kind));
        if (!step) return null;
        return step.id ? count((c) => c.officeId === office.id && c.outcome === null && c.stepId === step.id) : 0;
      });
      const outcomes = OUTCOMES.map((o) => count((c) => c.officeId === office.id && c.outcome === o.key));
      return { id: office.id, label: officeLabel(office), cells, outcomes };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  const unassigned = count((c) => c.officeId === null);

  return { columns, outcomes: OUTCOMES, rows, unassigned };
}

export async function listUnassigned(actor: Actor, round: RoundOption | null): Promise<ApplicantRow[]> {
  authorize(actor, { action: "recruit.see", officeId: null });
  const [rows, twice] = await Promise.all([
    db().application.findMany({ where: { ...roundWhere(round), officeId: null }, select: rowSelect, orderBy: { submittedAt: "desc" }, take: 500 }),
    twiceIn(round),
  ]);
  return rows.map((a) => toRow(a, twice));
}

// The LCs whose applicants this person may see, for the committee switcher.
export async function recruitingOffices(actor: Actor): Promise<{ id: number; label: string }[]> {
  const offices = await db().office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true } });
  return offices
    .filter((o) => can(actor, { action: "recruit.see", officeId: o.id }))
    .map((o) => ({ id: o.id, label: officeLabel(o) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
