"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { axisTop, barPath } from "@/lib/analytics/chart";
import { formatValue, type Unit } from "@/lib/analytics/format";

import s from "./reports.module.css";

export type Series = { key: string; label: string; unit: Unit; values: (number | null)[] };

const H = 150;
const [LEFT, RIGHT, TOP, BOTTOM] = [34, 4, 20, 24];
const PLOT = H - TOP - BOTTOM;
const BAR = 24;

const show = (unit: Unit, value: number | null) => (value === null ? "Nothing to count" : formatValue(unit, value));

const tick = (unit: Unit, n: number) => (unit === "percent" ? `${n}%` : n.toLocaleString("en-GB"));

function Multiple({ series, terms, soFar }: { series: Series; terms: string[]; soFar: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(160, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { unit, values } = series;
  const max = axisTop(unit, values);
  const band = (width - LEFT - RIGHT) / terms.length;
  const base = TOP + PLOT;
  const last = terms.length - 1;
  const at = (i: number) => {
    const v = values[i];
    return { cx: LEFT + band * (i + 0.5), y: v === null ? base : base - (v / max) * PLOT };
  };
  const label = (i: number) => `${terms[i]}${soFar && i === last ? " so far" : ""}`;
  const move = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last) + (e.key === "ArrowLeft" ? -1 : 1))));
  };

  return (
    <figure className={s.multiple}>
      <figcaption>{series.label}</figcaption>
      <div ref={box} style={{ position: "relative" }}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`${series.label}: ${terms.map((_, i) => `${label(i)}, ${show(unit, values[i])}`).join("; ")}`}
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
                  {tick(unit, n)}
                </text>
              </g>
            );
          })}
          {terms.map((term, i) => {
            const { cx, y } = at(i);
            const v = values[i];
            return (
              <g key={term}>
                {v !== null && v > 0 && <path className={`${i === last ? s.now : s.past} ${active === i ? s.active : ""}`} d={barPath(cx - BAR / 2, y, base, BAR)} />}
                <text className={s.term} x={cx} y={H - 6} textAnchor="middle">
                  {term}
                </text>
                {i === last && v !== null && (
                  <text className={s.cap} x={cx} y={y - 6} textAnchor="middle">
                    {show(unit, v)}
                  </text>
                )}
                <rect x={LEFT + band * i} y={TOP} width={band} height={PLOT} fill="transparent" onPointerEnter={() => setActive(i)} />
              </g>
            );
          })}
        </svg>
        {active !== null && (
          <div className={s.tip} aria-hidden="true" style={{ left: at(active).cx, top: at(active).y - (active === last ? 26 : 8) }}>
            <strong>{show(unit, values[active])}</strong>
            <span>{label(active)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}

export function TrendCharts({ terms, series, soFar }: { terms: string[]; series: Series[]; soFar: boolean }) {
  return (
    <div className={s.multiples}>
      {series.map((one) => (
        <Multiple key={one.key} series={one} terms={terms} soFar={soFar} />
      ))}
    </div>
  );
}
