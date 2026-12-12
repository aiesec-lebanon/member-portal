import Link from "next/link";

import s from "../compliance.module.css";

export function PolicyTabs({ current }: { current: "yours" | "accepted" }) {
  return (
    <nav className={`pill-nav ${s.tabs}`} aria-label="Policies">
      <Link href="/app/policies" aria-current={current === "yours" ? "page" : undefined}>
        Yours
      </Link>
      <Link href="/app/policies/accepted" aria-current={current === "accepted" ? "page" : undefined}>
        Who accepted
      </Link>
    </nav>
  );
}
