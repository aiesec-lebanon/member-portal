import "server-only";

import { type Actor, authorize } from "@/lib/access/policy";
import { isActive } from "@/lib/access/roles";
import { db } from "@/lib/db";
import { beirutDay } from "@/lib/format";
import { FEATURES, type Feature } from "@/lib/platform/features";

const DAY_MS = 86_400_000;
export const USAGE_PERIODS = [7, 30, 90] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

export async function recordUsage(personId: number, feature: Feature, now = new Date()) {
  const day = beirutDay(now);
  await db().usageDay.upsert({
    where: { day_feature_personId: { day, feature, personId } },
    create: { day, feature, personId },
    update: { views: { increment: 1 } },
  });
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

async function currentMemberIds(now: Date) {
  const positions = await db().position.findMany({
    where: { person: { purgedAt: null }, OR: [{ endsOn: null }, { endsOn: { gte: new Date(now.getTime() - DAY_MS) } }] },
    select: { personId: true, status: true, startsOn: true, endsOn: true },
  });
  return new Set(positions.filter((p) => isActive(p, now)).map((p) => p.personId));
}

type FeatureRow = { feature: string; people: number; visits: number };

async function byFeature(from: Date, to: Date): Promise<FeatureRow[]> {
  const rows = await db().$queryRaw<{ feature: string; people: bigint; visits: bigint }[]>`
    SELECT feature, COUNT(DISTINCT person_id) AS people, SUM(views) AS visits
    FROM usage_days WHERE day BETWEEN ${from}::date AND ${to}::date GROUP BY feature`;
  return rows.map((r) => ({ feature: r.feature, people: Number(r.people), visits: Number(r.visits) }));
}

async function peopleIn(from: Date, to: Date): Promise<number[]> {
  const rows = await db().$queryRaw<{ person_id: number }[]>`SELECT DISTINCT person_id FROM usage_days WHERE day BETWEEN ${from}::date AND ${to}::date`;
  return rows.map((r) => r.person_id);
}

// Counts only: admins never see who opened what.
export async function usageSummary(actor: Actor, days: UsagePeriod, now = new Date()) {
  authorize(actor, { action: "platform.manage" });
  const to = beirutDay(now);
  const from = new Date(to.getTime() - (days - 1) * DAY_MS);
  const beforeTo = new Date(from.getTime() - DAY_MS);
  const beforeFrom = new Date(beforeTo.getTime() - (days - 1) * DAY_MS);

  const [features, before, people, peopleBefore, daily, current] = await Promise.all([
    byFeature(from, to),
    byFeature(beforeFrom, beforeTo),
    peopleIn(from, to),
    peopleIn(beforeFrom, beforeTo),
    db().$queryRaw<{ day: Date; people: bigint }[]>`
      SELECT day, COUNT(DISTINCT person_id) AS people FROM usage_days WHERE day BETWEEN ${from}::date AND ${to}::date GROUP BY day`,
    currentMemberIds(now),
  ]);

  const perDay = new Map(daily.map((d) => [iso(d.day), Number(d.people)]));
  const inPeriod = new Map(features.map((f) => [f.feature, f]));
  const inBefore = new Map(before.map((f) => [f.feature, f]));
  const sum = (rows: FeatureRow[]) => rows.reduce((n, r) => n + r.visits, 0);

  return {
    days,
    from,
    to,
    people: people.length,
    peopleBefore: peopleBefore.length,
    members: { used: people.filter((id) => current.has(id)).length, of: current.size },
    visits: sum(features),
    visitsBefore: sum(before),
    daily: Array.from({ length: days }, (_, i) => {
      const day = iso(new Date(from.getTime() + i * DAY_MS));
      return { day, people: perDay.get(day) ?? 0 };
    }),
    features: (Object.entries(FEATURES) as [Feature, string][])
      .map(([key, label]) => ({ key, label, people: inPeriod.get(key)?.people ?? 0, visits: inPeriod.get(key)?.visits ?? 0, before: inBefore.get(key)?.people ?? 0 }))
      .sort((a, b) => b.people - a.people || b.visits - a.visits || a.label.localeCompare(b.label)),
  };
}
