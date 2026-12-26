import { navFor } from "@/app/app/nav";
import { defaultRightRows } from "@/lib/access/defaults";
import { type Actor, can, type Check } from "@/lib/access/policy";
import { grantsFor, resolveRights, type RoleKey } from "@/lib/access/rights";
import { type GuideRole, guideRole } from "@/lib/guides/roles";
import { TOURS, type TourStep } from "@/lib/tours";

export type Area = "day" | "team" | "recruit" | "admin";

export const AREAS: { key: Area; title: string }[] = [
  { key: "day", title: "Your day to day" },
  { key: "team", title: "What your role adds" },
  { key: "recruit", title: "Recruitment and onboarding" },
  { key: "admin", title: "Run the portal" },
];

// Screens with example data, taken at twice this size for sharp screens: their height at the shared width.
export const SHOT_WIDTH = 1168;
const SHOT_HEIGHTS = {
  home: 800, profile: 800, meetings: 584, events: 489, hours: 789, recognition: 651, people: 668, growth: 751, benefits: 580, policies: 579,
  announcements: 432, person: 800, "check-ins": 483, reviews: 467, talent: 800, reports: 800, cases: 336, recruitment: 477, applicant: 800,
  onboarding: 304, access: 800,
} as const;
type Shot = keyof typeof SHOT_HEIGHTS;
const MAX_HIGHLIGHTS = 4;

type Ctx = { actor: Actor; nav: Set<string>; office: number; fn: string | null };

type Feature = {
  id: string;
  tour: string;
  area: Area;
  shot?: Shot;
  when: (c: Ctx) => boolean;
  // Highlights about controls another feature covers, or that only some holders of the role get.
  skip?: string[];
  pick?: string[];
  text?: TourStep;
  // Admin tools: the opening line only.
  brief?: boolean;
};

const always = () => true;
const inNav = (href: string) => (c: Ctx) => c.nav.has(href);
const may = (check: (c: Ctx) => Check) => (c: Ctx) => can(c.actor, check(c));

const FEATURES: Feature[] = [
  { id: "home", tour: "/app", area: "day", shot: "home", when: always, skip: ["Your details", "Your roles"] },
  { id: "profile", tour: "/app/profile", area: "day", shot: "profile", when: always, skip: ["Membership letter", "Emergency contact"] },
  { id: "meetings", tour: "/app/meetings", area: "day", shot: "meetings", when: inNav("/app/meetings"), skip: ["Pick a committee", "Plan a meeting", "Who's away"] },
  { id: "events", tour: "/app/events", area: "day", shot: "events", when: inNav("/app/events"), skip: ["Pick a committee", "Add an event"] },
  { id: "hours", tour: "/app/hours", area: "day", shot: "hours", when: inNav("/app/hours"), skip: ["Your team's tasks", "Hours to confirm"] },
  { id: "recognition", tour: "/app/recognition", area: "day", shot: "recognition", when: inNav("/app/recognition") },
  { id: "people", tour: "/app/people", area: "day", shot: "people", when: inNav("/app/people"), skip: ["Pick a committee"] },
  { id: "growth", tour: "/app/growth", area: "day", shot: "growth", when: always, skip: ["One tab per part"] },
  { id: "benefits", tour: "/app/benefits", area: "day", shot: "benefits", when: inNav("/app/benefits"), skip: ["Add an offer", "Edit an offer"] },
  { id: "policies", tour: "/app/policies", area: "day", shot: "policies", when: inNav("/app/policies"), skip: ["Add a policy", "Who accepted", "Retired policies"] },
  { id: "letter", tour: "/app/letter", area: "day", when: always },
  { id: "handover", tour: "/app/handover", area: "day", when: always },
  { id: "concerns", tour: "/app/concerns", area: "day", when: always },
  { id: "bugs", tour: "/app/bugs", area: "day", when: always },
  { id: "your-data", tour: "/app/privacy", area: "day", when: always },

  { id: "plan-meetings", tour: "/app/meetings/new", area: "team", when: may((c) => ({ action: "meet.run", officeId: c.office })) },
  {
    id: "confirm-hours",
    tour: "/app/hours",
    area: "team",
    text: { title: "Your team's hours", body: "Set the hours on your team's finished ClickUp tasks, and confirm the hours they logged by hand." },
    pick: ["Your team's tasks", "Hours to confirm"],
    when: may((c) => ({ action: "hours.confirm", officeId: c.office, function: c.fn })),
  },
  { id: "add-events", tour: "/app/events/new", area: "team", when: may((c) => ({ action: "event.create", officeId: c.office })) },
  { id: "announcements", tour: "/app/announcements", area: "team", shot: "announcements", when: inNav("/app/announcements") },
  {
    id: "person",
    tour: "/app/people/[id]",
    area: "team",
    shot: "person",
    when: may((c) => ({ action: "person.read", person: { personId: c.actor.personId + 1, positions: [{ officeId: c.office, function: c.fn }] } })),
    skip: ["Emergency contact", "Their checklists", "Check-in notes"],
  },
  { id: "check-ins", tour: "/app/check-ins", area: "team", shot: "check-ins", when: inNav("/app/check-ins"), skip: ["Pick a committee", "Pulse results"] },
  { id: "reviews", tour: "/app/reviews", area: "team", shot: "reviews", when: inNav("/app/reviews"), skip: ["Pick a committee"] },
  { id: "next-term", tour: "/app/talent", area: "team", shot: "talent", when: inNav("/app/talent"), skip: ["Pick a committee"] },
  { id: "reports", tour: "/app/reports", area: "team", shot: "reports", when: inNav("/app/reports"), pick: ["Main figures", "Recent terms", "In detail", "More reports"] },
  { id: "targets", tour: "/app/reports/targets", area: "team", when: may((c) => ({ action: "report.targets", officeId: c.office })) },
  { id: "policies-accepted", tour: "/app/policies/accepted", area: "team", when: may((c) => ({ action: "policy.track", officeId: c.office })) },
  { id: "add-policy", tour: "/app/policies/new", area: "team", when: may(() => ({ action: "policy.manage" })) },
  { id: "add-offer", tour: "/app/benefits/new", area: "team", when: may(() => ({ action: "benefits.manage" })) },
  { id: "cases", tour: "/app/cases", area: "team", shot: "cases", when: inNav("/app/cases") },

  { id: "recruitment", tour: "/app/recruitment", area: "recruit", shot: "recruitment", when: inNav("/app/recruitment"), pick: ["Committees", "Steps", "Applicants"] },
  { id: "interviews", tour: "/app/recruitment/interviews", area: "recruit", shot: "applicant", when: may((c) => ({ action: "recruit.interview", officeId: c.office })) },
  { id: "recruitment-setup", tour: "/app/recruitment/setup", area: "recruit", when: may((c) => ({ action: "recruit.setup", officeId: c.office })), skip: ["Switch tabs"] },
  { id: "onboarding", tour: "/app/onboarding", area: "recruit", shot: "onboarding", when: inNav("/app/onboarding"), skip: ["Checklists"] },
  { id: "checklists", tour: "/app/onboarding/setup", area: "recruit", when: may((c) => ({ action: "onboard.setup", officeId: c.office })) },

  { id: "access", tour: "/app/admin/access", area: "admin", shot: "access", when: inNav("/app/admin/access"), brief: true },
  { id: "public-site", tour: "/app/admin/content", area: "admin", when: inNav("/app/admin/content"), brief: true },
  { id: "member-sync", tour: "/app/admin/sync", area: "admin", when: inNav("/app/admin/sync"), brief: true },
  { id: "clickup", tour: "/app/admin/clickup", area: "admin", when: inNav("/app/admin/clickup"), brief: true },
  { id: "bug-reports", tour: "/app/admin/bugs", area: "admin", when: inNav("/app/admin/bugs"), brief: true },
  { id: "usage", tour: "/app/admin/usage", area: "admin", when: inNav("/app/admin/usage"), brief: true },
  { id: "privacy-requests", tour: "/app/admin/privacy", area: "admin", when: inNav("/app/admin/privacy"), brief: true },
  { id: "audit-log", tour: "/app/admin/audit", area: "admin", when: inNav("/app/admin/audit"), brief: true },
];

// Someone holding the role in an LC (or the MC, for national roles) with only the default rights.
function contextFor(role: RoleKey): Ctx {
  const grants = grantsFor(role, 1001, "Marketing");
  const actor: Actor = { personId: 1, standing: "current", grants, rights: resolveRights(grants, defaultRightRows()) };
  const { main, account, admin } = navFor(actor);
  return { actor, nav: new Set([...main, ...account, ...admin].map((i) => i.href)), office: grants[0].officeId, fn: grants[0].function };
}

const tourSteps = (path: string): TourStep[] => {
  const tour = TOURS.find((t) => t.path === path);
  if (!tour) throw new Error(`No tour for ${path}`);
  return tour.steps;
};

export type GuideFeature = { id: string; area: Area; title: string; body: string; highlights: TourStep[]; shot?: { src: string; height: number }; only?: string };
export type Guide = GuideRole & { areas: { key: Area; title: string; features: GuideFeature[] }[] };

function describe(feature: Feature): Omit<GuideFeature, "only"> {
  const [opening, ...rest] = tourSteps(feature.tour);
  const { title, body } = feature.text ?? opening;
  const highlights = feature.brief
    ? []
    : rest
        .filter((s) => (feature.pick ? feature.pick.includes(s.title) : !feature.skip?.includes(s.title)))
        .slice(0, MAX_HIGHLIGHTS)
        .map(({ title, body }) => ({ title, body }));
  const shot = feature.shot && { src: `/guides/shots/${feature.shot}.jpg`, height: SHOT_HEIGHTS[feature.shot] };
  return { id: feature.id, area: feature.area, title, body, highlights, shot };
}

export function guideFor(slug: string): Guide | undefined {
  const role = guideRole(slug);
  if (!role) return undefined;
  const holders = role.roles.map((r) => ({ ...r, ctx: contextFor(r.key) }));
  const features = FEATURES.flatMap((f) => {
    const who = holders.filter((h) => f.when(h.ctx));
    if (who.length === 0) return [];
    const only = who.length < holders.length ? `${who.map((h) => h.label).join(" and ")} only` : undefined;
    return [{ ...describe(f), only }];
  });
  const areas = AREAS.map((a) => ({ ...a, features: features.filter((f) => f.area === a.key) })).filter((a) => a.features.length > 0);
  return { ...role, areas };
}
