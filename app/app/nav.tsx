import {
  Activity,
  Bug,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Compass,
  Eye,
  FileCheck,
  FolderLock,
  Gift,
  Globe,
  HandHeart,
  HeartHandshake,
  House,
  Inbox,
  KeyRound,
  LifeBuoy,
  ListChecks,
  Megaphone,
  MessageSquareWarning,
  NotebookPen,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Sprout,
  Target,
  Ticket,
  UserRound,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { type Actor, can, hasBenefits, hasDirectory } from "@/lib/access/policy";
import { hasAny } from "@/lib/access/rights";
import { handlesCases } from "@/lib/compliance/rules";
import { rank } from "@/lib/growth/rules";

export type NavItem = { href: string; label: string; icon: ReactNode; count?: number; counted?: string; exact?: boolean; also?: string };

const PHONE_FIRST = ["/app", "/app/people", "/app/meetings", "/app/hours"];

// The phone tab bar holds five; past that, four stay and the rest go under More.
export function phoneTabs(main: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
  if (main.length <= 5) return { tabs: main, more: [] };
  const rank = (item: NavItem) => (PHONE_FIRST.includes(item.href) ? 0 : 1);
  const keep = new Set([...main].sort((a, b) => rank(a) - rank(b)).slice(0, 4));
  return { tabs: main.filter((i) => keep.has(i)), more: main.filter((i) => !keep.has(i)) };
}

export const recruits = (actor: Actor) => Boolean(actor.rights && (hasAny(actor.rights.see) || hasAny(actor.rights.interview)));

// Only pages that exist and that this person may open.
export function navFor(actor: Actor, { toScore = 0, newBugs = 0, viewAs = false } = {}): { main: NavItem[]; account: NavItem[]; admin: NavItem[] } {
  const main: NavItem[] = [{ href: "/app", label: "Home", icon: <House className="ic" aria-hidden /> }];
  if (hasDirectory(actor)) main.push({ href: "/app/people", label: "People", icon: <Users className="ic" aria-hidden /> });
  if (hasBenefits(actor)) main.push({ href: "/app/benefits", label: "Benefits", icon: <Gift className="ic" aria-hidden /> });
  if (recruits(actor)) main.push({ href: "/app/recruitment", label: "Recruitment", icon: <ClipboardList className="ic" aria-hidden />, count: toScore, counted: "to score" });
  if (actor.rights && hasAny(actor.rights.onboard)) main.push({ href: "/app/onboarding", label: "Onboarding", icon: <Sprout className="ic" aria-hidden /> });
  if (actor.standing === "current") {
    main.push({ href: "/app/meetings", label: "Meetings", icon: <CalendarDays className="ic" aria-hidden /> });
    main.push({ href: "/app/events", label: "Events", icon: <Ticket className="ic" aria-hidden /> });
    main.push({ href: "/app/hours", label: "Hours", icon: <Clock className="ic" aria-hidden /> });
    main.push({ href: "/app/recognition", label: "Recognition", icon: <HandHeart className="ic" aria-hidden /> });
  }
  if (actor.rights && hasAny(actor.rights.announce)) main.push({ href: "/app/announcements", label: "Announcements", icon: <Megaphone className="ic" aria-hidden /> });
  if (actor.rights && hasAny(actor.rights.checkin)) main.push({ href: "/app/check-ins", label: "Check-ins", icon: <HeartHandshake className="ic" aria-hidden /> });
  if (actor.standing === "current" && ((actor.rights && hasAny(actor.rights.review)) || actor.grants.some((g) => rank(g) >= 1)))
    main.push({ href: "/app/reviews", label: "Reviews", also: "/app/growth/", icon: <ClipboardCheck className="ic" aria-hidden /> });
  if (actor.rights && hasAny(actor.rights.talent)) main.push({ href: "/app/talent", label: "Next term", icon: <Compass className="ic" aria-hidden /> });
  if (actor.rights && hasAny(actor.rights.reports)) main.push({ href: "/app/reports", label: "Reports", icon: <ChartColumn className="ic" aria-hidden /> });
  if (handlesCases(actor)) main.push({ href: "/app/cases", label: "Cases", icon: <FolderLock className="ic" aria-hidden /> });
  main.push({ href: "/app/handover", label: "Handover", icon: <NotebookPen className="ic" aria-hidden /> });
  const admin: NavItem[] = [];
  if (can(actor, { action: "content.edit" })) admin.push({ href: "/app/admin/content", label: "Public site", icon: <Globe className="ic" aria-hidden /> });
  if (can(actor, { action: "access.edit" })) admin.push({ href: "/app/admin/access", label: "Access", icon: <KeyRound className="ic" aria-hidden /> });
  if (can(actor, { action: "platform.manage" })) {
    admin.push({ href: "/app/admin/sync", label: "Member sync", icon: <RefreshCw className="ic" aria-hidden /> });
    admin.push({ href: "/app/admin/clickup", label: "ClickUp", icon: <ListChecks className="ic" aria-hidden /> });
    admin.push({ href: "/app/admin/bugs", label: "Bug reports", icon: <Bug className="ic" aria-hidden />, count: newBugs, counted: "new" });
    admin.push({ href: "/app/admin/usage", label: "Usage", icon: <Activity className="ic" aria-hidden /> });
  }
  if (viewAs && can(actor, { action: "access.edit" })) admin.push({ href: "/app/admin/view-as", label: "View as", icon: <Eye className="ic" aria-hidden /> });
  if (can(actor, { action: "privacy.manage" })) admin.push({ href: "/app/admin/privacy", label: "Privacy requests", icon: <Inbox className="ic" aria-hidden /> });
  if (can(actor, { action: "audit.read" })) admin.push({ href: "/app/admin/audit", label: "Audit log", icon: <ScrollText className="ic" aria-hidden /> });
  const account: NavItem[] = [
    { href: "/app/profile", label: "Your profile", icon: <UserRound className="ic" aria-hidden /> },
    { href: "/app/growth", label: "Your growth", exact: true, icon: <Target className="ic" aria-hidden /> },
  ];
  if (actor.standing === "current") account.push({ href: "/app/policies", label: "Policies", icon: <FileCheck className="ic" aria-hidden /> });
  account.push(
    { href: "/app/concerns", label: "Raise a concern", icon: <MessageSquareWarning className="ic" aria-hidden /> },
    { href: "/app/bugs", label: "Report a problem", icon: <LifeBuoy className="ic" aria-hidden /> },
    { href: "/app/privacy", label: "Your data", icon: <ShieldCheck className="ic" aria-hidden /> },
  );
  return { main, account, admin };
}
