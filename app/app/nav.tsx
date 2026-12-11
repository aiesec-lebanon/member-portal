import { Globe, House, Users } from "lucide-react";
import type { ReactNode } from "react";

import { type Actor, can, hasDirectory } from "@/lib/access/policy";

export type NavItem = { href: string; label: string; icon: ReactNode };

// Only pages that exist and that this person may open.
export function navFor(actor: Actor): { main: NavItem[]; admin: NavItem[] } {
  const main: NavItem[] = [{ href: "/app", label: "Home", icon: <House className="ic" aria-hidden /> }];
  if (hasDirectory(actor)) main.push({ href: "/app/people", label: "People", icon: <Users className="ic" aria-hidden /> });
  const admin: NavItem[] = [];
  if (can(actor, { action: "content.edit" })) admin.push({ href: "/app/admin/content", label: "Public site", icon: <Globe className="ic" aria-hidden /> });
  return { main, admin };
}
