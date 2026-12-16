import { Eye, TrendingDown, TrendingUp, UserCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { USAGE_PERIODS, type UsagePeriod, usageSummary } from "@/lib/data/usage";
import { dayMonthUtc } from "@/lib/format";
import { cn } from "@/lib/utils";

import { first } from "../../people/shared";
import { DailyChart } from "./DailyChart";
import s from "./usage.module.css";

export const metadata: Metadata = { title: "Usage" };

const n = (value: number) => value.toLocaleString("en-GB");
const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function Change({ now, before, days }: { now: number; before: number; days: number }) {
  const diff = now - before;
  if (diff === 0) return <span className="foot">Same as the {days} days before</span>;
  return (
    <span className={cn("foot", diff > 0 ? s.up : s.down)}>
      {diff > 0 ? <TrendingUp className="ic" aria-hidden /> : <TrendingDown className="ic" aria-hidden />}
      {diff > 0 ? "Up" : "Down"} {n(Math.abs(diff))} on the {days} days before
    </span>
  );
}

function Tile({ icon, label, value, children }: { icon: ReactNode; label: string; value: string; children?: ReactNode }) {
  return (
    <div className="card stat-card">
      <span className="label">
        {icon}
        {label}
      </span>
      <span className="value">{value}</span>
      {children}
    </div>
  );
}

export default async function UsagePage(props: PageProps<"/app/admin/usage">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "platform.manage" })) notFound();
  const asked = Number(first((await props.searchParams).days));
  const days: UsagePeriod = USAGE_PERIODS.find((d) => d === asked) ?? 30;
  const u = await usageSummary(actor, days);
  const top = Math.max(1, ...u.features.map((f) => f.people));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Usage</h1>
          <p className="t-muted">
            Which parts of the portal people open, {dayMonthUtc(u.from)} to {dayMonthUtc(u.to)}. Counts only: nobody&apos;s name is shown.
          </p>
        </div>
      </div>

      <nav className={cn("tabs", s.tabs)} aria-label="Period">
        {USAGE_PERIODS.map((d) => (
          <Link key={d} href={d === 30 ? "/app/admin/usage" : `/app/admin/usage?days=${d}`} aria-current={d === days ? "page" : undefined}>
            Last {d} days
          </Link>
        ))}
      </nav>

      <div className={s.stack}>
        <div className={s.tiles}>
          <Tile icon={<Users className="ic" aria-hidden />} label="People" value={n(u.people)}>
            <Change now={u.people} before={u.peopleBefore} days={days} />
          </Tile>
          <Tile icon={<UserCheck className="ic" aria-hidden />} label="Current members" value={`${pct(u.members.used, u.members.of)}%`}>
            <span className="foot">
              {n(u.members.used)} of {n(u.members.of)} opened it
            </span>
          </Tile>
          <Tile icon={<Eye className="ic" aria-hidden />} label="Visits" value={n(u.visits)}>
            <Change now={u.visits} before={u.visitsBefore} days={days} />
          </Tile>
        </div>

        <section className="card" aria-labelledby="daily">
          <div className="card-head">
            <h2 id="daily">People each day</h2>
          </div>
          <DailyChart points={u.daily} />
        </section>

        <section className={cn("card", s.tableCard)} aria-labelledby="features">
          <div className="card-head">
            <h2 id="features">Features</h2>
          </div>
          <div className={s.tableScroll} role="region" aria-labelledby="features" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">People</th>
                  <th scope="col" className={s.num}>
                    Visits
                  </th>
                  <th scope="col">Change in people</th>
                </tr>
              </thead>
              <tbody>
                {u.features.map((f) => (
                  <tr key={f.key} className={f.people === 0 ? s.unused : undefined}>
                    <th scope="row">{f.label}</th>
                    <td>
                      {f.people === 0 ? (
                        "Nobody"
                      ) : (
                        <span className={s.people}>
                          <span className={s.track} aria-hidden="true">
                            <i style={{ width: `${(f.people / top) * 100}%` }} />
                          </span>
                          <span>
                            {n(f.people)} <small>{pct(f.people, u.people)}%</small>
                          </span>
                        </span>
                      )}
                    </td>
                    <td className={s.num}>{n(f.visits)}</td>
                    <td className={s.change}>
                      {f.people === f.before ? (
                        <span className={s.same}>Same</span>
                      ) : (
                        <span className={f.people > f.before ? s.up : s.down}>
                          {f.people > f.before ? "Up" : "Down"} {n(Math.abs(f.people - f.before))}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
