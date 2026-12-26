import type { Unit } from "@/lib/analytics/format";

// A round axis top. Halfway is a gridline, so a count's top must halve to a whole number.
export function axisTop(unit: Unit, values: (number | null)[]) {
  if (unit === "percent") return 100;
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  if (max <= 2) return 2;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * step).find((n) => n >= max && (unit !== "count" || Number.isInteger(n / 2)))!;
}

// Square at the baseline, rounded up to 4px at the data end.
export function barPath(x: number, y: number, base: number, width: number) {
  const r = Math.min(4, base - y, width / 2);
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${base}Z`;
}
