import Link from "next/link";

import s from "./growth.module.css";

export const TABS = [
  { key: "goals", label: "Goals" },
  { key: "reviews", label: "Reviews" },
  { key: "learning", label: "Learning" },
  { key: "next", label: "Next term" },
] as const;
export type Tab = (typeof TABS)[number]["key"];

export const tabOf = (value: string | undefined): Tab => TABS.find((t) => t.key === value)?.key ?? "goals";

export function Tabs({ base, current, next }: { base: string; current: Tab; next: boolean }) {
  return (
    <nav className={`pill-nav ${s.tabs}`} aria-label="Growth">
      {TABS.filter((t) => next || t.key !== "next").map((t) => (
        <Link key={t.key} href={t.key === "goals" ? base : `${base}?tab=${t.key}`} aria-current={t.key === current ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
