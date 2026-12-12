"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// A link inside a <details> menu closes the menu, since the layout around it stays open across pages.
type Props = { href: string; icon: ReactNode; count?: number; counted?: string; exact?: boolean; also?: string; children: ReactNode };

export function NavLink({ href, icon, count, counted, exact, also, children }: Props) {
  const pathname = usePathname();
  const current = pathname === href || (!exact && href !== "/app" && pathname.startsWith(`${href}/`)) || (also !== undefined && pathname.startsWith(also));
  return (
    <Link href={href} aria-current={current ? "page" : undefined} onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}>
      {icon}
      {children}
      {count ? (
        <span className="count" aria-label={`${count} ${counted ?? ""}`.trim()}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
