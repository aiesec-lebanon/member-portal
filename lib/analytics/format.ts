export type Unit = "count" | "percent" | "hours";

export const formatValue = (unit: Unit, value: number) =>
  unit === "percent" ? `${value}%` : unit === "hours" ? `${value.toLocaleString("en-GB")} h` : value.toLocaleString("en-GB");
