"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { axisTop, barPath } from "@/lib/analytics/chart";

import s from "./usage.module.css";

type Point = { day: string; people: number };

const H = 200;
const [LEFT, RIGHT, TOP, BOTTOM] = [34, 4, 16, 26];
const PLOT = H - TOP - BOTTOM;
const GAP = 2;

const dayLabel = (day: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const weekday = (day: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const people = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "person" : "people"}`;

export function DailyChart({ points }: { points: Point[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const values = points.map((p) => p.people);
  const max = axisTop("count", values);
  const last = points.length - 1;
  const band = (width - LEFT - RIGHT) / points.length;
  const barWidth = Math.max(2, Math.min(24, band - GAP));
  const base = TOP + PLOT;
  const at = (i: number) => ({ cx: LEFT + band * (i + 0.5), y: base - (values[i] / max) * PLOT });
  // About six date labels, always including today.
  const every = Math.max(1, Math.ceil(points.length / 6));
  const busiest = values.indexOf(Math.max(...values));
  const average = Math.round(values.reduce((a, b) => a + b, 0) / Math.max(1, values.length));
  const move = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last) + (e.key === "ArrowLeft" ? -1 : 1))));
  };

  return (
    <figure className={s.chart}>
      <div ref={box} style={{ position: "relative" }}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`People each day. Most: ${people(values[busiest] ?? 0)} on ${dayLabel(points[busiest].day)}. Average: ${people(average)}. Use the arrow keys to read each day.`}
          onFocus={() => setActive(last)}
          onBlur={() => setActive(null)}
          onKeyDown={move}
          onPointerLeave={() => setActive(null)}
        >
          {[0, max / 2, max].map((n) => {
            const y = base - (n / max) * PLOT;
            return (
              <g key={n}>
                <line className={s.grid} x1={LEFT} x2={width - RIGHT} y1={y} y2={y} />
                <text className={s.tick} x={LEFT - 6} y={y} textAnchor="end" dominantBaseline="middle">
                  {n.toLocaleString("en-GB")}
                </text>
              </g>
            );
          })}
          {points.map((p, i) => {
            const { cx, y } = at(i);
            return (
              <g key={p.day}>
                {p.people > 0 && <path className={`${s.bar} ${active === i ? s.active : ""}`} d={barPath(cx - barWidth / 2, y, base, barWidth)} />}
                {(last - i) % every === 0 && (
                  <text className={s.date} x={cx} y={H - 8} textAnchor="middle">
                    {dayLabel(p.day)}
                  </text>
                )}
                <rect x={LEFT + band * i} y={TOP} width={band} height={PLOT} fill="transparent" onPointerEnter={() => setActive(i)} />
              </g>
            );
          })}
        </svg>
        {active !== null && (
          <div className={s.tip} aria-live="polite" style={{ left: at(active).cx, top: at(active).y - 8 }}>
            <strong>{people(values[active])}</strong>
            <span>{weekday(points[active].day)}</span>
          </div>
        )}
      </div>
      <details className={s.asTable}>
        <summary>Show as a table</summary>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">People</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day}>
                <td>{weekday(p.day)}</td>
                <td>{p.people.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
