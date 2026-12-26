import type { lcsTable } from "@/lib/data/reports";

type Row = NonNullable<Awaited<ReturnType<typeof lcsTable>>>["total"];

// The All LCs columns, shared by the page and the CSV.
export const COLUMNS: { key: keyof Row; label: string; unit: "count" | "percent" | "hours" }[] = [
  { key: "members", label: "Members", unit: "count" },
  { key: "joined", label: "Joined", unit: "count" },
  { key: "left", label: "Left", unit: "count" },
  { key: "stayed", label: "Stayed from last term", unit: "percent" },
  { key: "attendance", label: "Attendance", unit: "percent" },
  { key: "perMember", label: "Hours per member", unit: "hours" },
  { key: "applications", label: "Applications", unit: "count" },
  { key: "reviewed", label: "Reviewed", unit: "percent" },
];
