// Each part of the portal, keyed by its first path segment after /app (two under /app/admin).
export const FEATURES = {
  home: "Home",
  people: "People",
  benefits: "Benefits",
  recruitment: "Recruitment",
  onboarding: "Onboarding",
  meetings: "Meetings",
  events: "Events",
  hours: "Hours",
  away: "Away days",
  recognition: "Recognition",
  announcements: "Announcements",
  "check-ins": "Check-ins",
  reviews: "Reviews",
  growth: "Your growth",
  talent: "Next term",
  reports: "Reports",
  cases: "Cases",
  handover: "Handover",
  profile: "Your profile",
  letter: "Membership letter",
  policies: "Policies",
  concerns: "Raise a concern",
  bugs: "Report a problem",
  privacy: "Your data",
  "admin/content": "Public site",
  "admin/access": "Access",
  "admin/view-as": "View as",
  "admin/privacy": "Privacy requests",
  "admin/audit": "Audit log",
  "admin/sync": "Member sync",
  "admin/bugs": "Bug reports",
  "admin/clickup": "ClickUp",
  "admin/usage": "Usage",
} as const;

export type Feature = keyof typeof FEATURES;

export function featureOf(path: string): Feature | null {
  const parts = path.split(/[?#]/)[0].split("/").filter(Boolean);
  if (parts[0] !== "app") return null;
  const key = parts.length === 1 ? "home" : parts[1] === "admin" ? `admin/${parts[2]}` : parts[1];
  return key in FEATURES ? (key as Feature) : null;
}
