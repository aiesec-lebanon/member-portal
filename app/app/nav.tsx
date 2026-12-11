import { Gift, Globe, House, Inbox, ScrollText, ShieldCheck, UserRound, Users } from "lucide-react";
import type { ReactNode } from "react";

import { type Actor, can, hasBenefits, isDirectoryLeader } from "@/lib/access/policy";

export type NavItem = { href: string; label: string; icon: ReactNode };

// Only pages that exist and that this person may open.
export function navFor(actor: Actor): { main: NavItem[]; account: NavItem[]; admin: NavItem[] } {
  const main: NavItem[] = [{ href: "/app", label: "Home", icon: <House className="ic" aria-hidden /> }];
  if (isDirectoryLeader(actor)) main.push({ href: "/app/people", label: "People", icon: <Users className="ic" aria-hidden /> });
  if (hasBenefits(actor)) main.push({ href: "/app/benefits", label: "Benefits", icon: <Gift className="ic" aria-hidden /> });
  const admin: NavItem[] = [];
  if (can(actor, { action: "content.edit" })) admin.push({ href: "/app/admin/content", label: "Public site", icon: <Globe className="ic" aria-hidden /> });
  if (can(actor, { action: "privacy.manage" })) admin.push({ href: "/app/admin/privacy", label: "Privacy requests", icon: <Inbox className="ic" aria-hidden /> });
  if (can(actor, { action: "audit.read" })) admin.push({ href: "/app/admin/audit", label: "Audit log", icon: <ScrollText className="ic" aria-hidden /> });
  const account = [
    { href: "/app/profile", label: "Your profile", icon: <UserRound className="ic" aria-hidden /> },
    { href: "/app/privacy", label: "Your data", icon: <ShieldCheck className="ic" aria-hidden /> },
  ];
  return { main, account, admin };
}
