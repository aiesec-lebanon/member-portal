import { CalendarCheck, CircleCheck, CircleX, ClipboardCheck, Clock, Repeat, Target, TrendingDown, TrendingUp, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { Share } from "@/lib/analytics/figures";
import { formatValue, type Unit } from "@/lib/analytics/format";
import { formatFigure, type Metric } from "@/lib/analytics/targets";

import s from "./reports.module.css";

const TABS = [
  { href: "/app/reports", label: "Committee" },
  { href: "/app/reports/lcs", label: "All LCs" },
  { href: "/app/reports/impact", label: "Impact" },
] as const;

export function ReportTabs({ current, term }: { current: (typeof TABS)[number]["href"]; term: string }) {
  return (
    <nav className={`pill-nav ${s.tabs}`} aria-label="Reports">
      {TABS.map((t) => (
        <Link key={t.href} href={`${t.href}?term=${term}`} aria-current={t.href === current ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export const Nothing = () => (
  <span className={s.none}>
    <span aria-hidden="true">–</span>
    <span className="sr-only">Nothing to count</span>
  </span>
);

export const count = (n: number) => n.toLocaleString("en-GB");
export const hours = (n: number) => formatValue("hours", n);

export function ShareValue({ share }: { share: Share }) {
  if (share.percent === null) return <Nothing />;
  return (
    <>
      {share.percent}%<small>{`${count(share.count)} of ${count(share.of)}`}</small>
    </>
  );
}

// Averages of answers show from 5 answers, so nobody's answer can be singled out.
export function AverageValue({ value, outOf, answers }: { value: number | null; outOf: number; answers: number }) {
  if (value === null) return answers === 0 ? <Nothing /> : <span className={s.none}>{answers === 1 ? "1 answer" : `${answers} answers`}</span>;
  return (
    <>
      {value.toLocaleString("en-GB")}
      <small>out of {outOf}</small>
    </>
  );
}

export type FigureRow = { label: string; now: ReactNode; before: ReactNode };

export function FigureTable({ caption, term, previous, soFar, rows }: { caption: string; term: string; previous: string; soFar: boolean; rows: FigureRow[] }) {
  return (
    <table className={`${s.figures} ${s.compare}`}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">Figure</span>
          </th>
          <th scope="col">{soFar ? `${term} so far` : term}</th>
          <th scope="col">{previous}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            <td>{r.now}</td>
            <td>{r.before}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Ranked({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  if (items.length === 0) return null;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <div className={s.rankedBlock}>
      <h3 className={s.subhead}>{title}</h3>
      <ul className={s.ranked}>
        {items.map((i) => (
          <li key={i.label}>
            <span>{i.label}</span>
            <span className={s.track} aria-hidden="true">
              <i style={{ width: `${(i.count / max) * 100}%` }} />
            </span>
            <span>{count(i.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICONS: Record<Metric, ReactNode> = {
  members: <Users className="ic" aria-hidden />,
  joined: <UserPlus className="ic" aria-hidden />,
  stayed: <Repeat className="ic" aria-hidden />,
  attendance: <CalendarCheck className="ic" aria-hidden />,
  hours_per_member: <Clock className="ic" aria-hidden />,
  reviews: <ClipboardCheck className="ic" aria-hidden />,
};

type Headline = { key: Metric; label: string; unit: Unit; value: number | null; before: number | null; target?: number; met: boolean | null };

function Change({ unit, value, before, previous }: { unit: Unit; value: number | null; before: number | null; previous: string }) {
  if (value === null || before === null) return null;
  const diff = Math.round((value - before) * 10) / 10;
  if (diff === 0) return <span className="foot">Same as {previous}</span>;
  const size = unit === "percent" ? `${Math.abs(diff)} ${Math.abs(diff) === 1 ? "point" : "points"}` : formatValue(unit, Math.abs(diff));
  return (
    <span className={`foot ${diff > 0 ? s.up : s.down}`}>
      {diff > 0 ? <TrendingUp className="ic" aria-hidden /> : <TrendingDown className="ic" aria-hidden />}
      {diff > 0 ? "Up" : "Down"} {size} on {previous}
    </span>
  );
}

export function HeadlineTiles({ items, previous, soFar }: { items: Headline[]; previous: string; soFar: boolean }) {
  return (
    <div className={s.tiles}>
      {items.map((h) => (
        <div key={h.key} className="card stat-card">
          <span className="label">
            {ICONS[h.key]}
            {h.label}
          </span>
          <span className="value">{h.value === null ? <Nothing /> : formatFigure(h.key, h.value)}</span>
          <Change unit={h.unit} value={h.value} before={h.before} previous={previous} />
          {h.target !== undefined && (
            <span className={s.targetLine}>
              <Target className="ic" aria-hidden />
              <span>
                Target <strong>{formatFigure(h.key, h.target)}</strong>
              </span>
              {h.met === true && (
                <span className={`${s.met} ${s.status}`}>
                  <CircleCheck className="ic" aria-hidden />
                  Met
                </span>
              )}
              {h.met === false && !soFar && (
                <span className={`${s.missed} ${s.status}`}>
                  <CircleX className="ic" aria-hidden />
                  Missed
                </span>
              )}
              {h.met === false && soFar && <span className={s.status}>Not yet</span>}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
