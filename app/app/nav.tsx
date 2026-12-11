import { House } from "lucide-react";
import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; icon: ReactNode };

// Only pages that exist and that this person may open.
export function navFor(): { main: NavItem[]; admin: NavItem[] } {
  return {
    main: [{ href: "/app", label: "Home", icon: <House className="ic" aria-hidden /> }],
    admin: [],
  };
}
