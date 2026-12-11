"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// A link inside a <details> menu closes the menu, since the layout around it stays open across pages.
export function NavLink({ href, icon, count, children }: { href: string; icon: ReactNode; count?: number; children: ReactNode }) {
  const pathname = usePathname();
  const current = href === "/app" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={current ? "page" : undefined} onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}>
      {icon}
      {children}
      {count ? (
        <span className="count" aria-label={`${count} to score`}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
