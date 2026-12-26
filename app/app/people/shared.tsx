import Link from "next/link";

export type Params = Record<string, string | string[] | undefined>;

export const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
export const toInt = (value: string | undefined) => (value && /^\d+$/.test(value) ? Number(value) : undefined);

export function ViewSwitch({ current }: { current: "teams" | "list" }) {
  return (
    <nav className="segmented" aria-label="View">
      <Link href="/app/people" aria-current={current === "teams" ? "page" : undefined}>
        Teams
      </Link>
      <Link href="/app/people?view=list" aria-current={current === "list" ? "page" : undefined}>
        List
      </Link>
    </nav>
  );
}
