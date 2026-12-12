import { z } from "zod";

export const METRICS = [
  { key: "members", label: "Members", unit: "count" },
  { key: "joined", label: "Joined", unit: "count" },
  { key: "stayed", label: "Stayed from last term", unit: "percent" },
  { key: "attendance", label: "Attendance", unit: "percent" },
  { key: "hours_per_member", label: "Hours per member", unit: "hours" },
  { key: "reviews", label: "Reviewed this term", unit: "percent" },
] as const;
export type Metric = (typeof METRICS)[number]["key"];
export type Targets = Partial<Record<Metric, number>>;

export const isMetric = (value: string): value is Metric => METRICS.some((m) => m.key === value);

export function formatFigure(metric: Metric, value: number): string {
  const unit = METRICS.find((m) => m.key === metric)!.unit;
  return unit === "percent" ? `${value}%` : unit === "hours" ? `${value} h` : String(value);
}

// Met once the figure reaches the target; nothing to say without both.
export const met = (actual: number | null, target: number | undefined) => (actual === null || target === undefined ? null : actual >= target);

const LIMITS = { count: { max: 10_000, step: 1 }, percent: { max: 100, step: 1 }, hours: { max: 1_000, step: 0.1 } };

const field = (unit: (typeof METRICS)[number]["unit"]) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.coerce
      .number({ error: "Enter a number." })
      .min(0, "Enter 0 or more.")
      .max(LIMITS[unit].max, `Enter ${LIMITS[unit].max.toLocaleString("en")} or less.`)
      .refine((n) => Math.abs(Math.round(n / LIMITS[unit].step) * LIMITS[unit].step - n) < 1e-9, unit === "hours" ? "Use one decimal at most." : "Use a whole number.")
      .nullable(),
  );

// Blank means no target.
export const targetsSchema = z.object(Object.fromEntries(METRICS.map((m) => [m.key, field(m.unit)])) as Record<Metric, ReturnType<typeof field>>);
