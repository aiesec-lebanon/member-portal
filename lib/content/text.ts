import { CONTACT_EMAIL } from "@/lib/site";

export type TextDef = { group: string; label: string; hint?: string; max: number; long?: boolean; email?: boolean; optional?: boolean; value: string };

// Single pieces of page text. The value here is the default until an admin changes it.
export const PAGE_TEXT = {
  "home.heroTitle": { group: "Home page", label: "Headline", max: 80, value: "Lead with purpose, starting at your university" },
  "home.heroLead": {
    group: "Home page",
    label: "Introduction",
    long: true,
    max: 300,
    value:
      "Join AIESEC in Lebanon at LAU or AUB. You take on real responsibility in a team, run projects and events, and grow as a leader with young people from more than 100 countries and territories.",
  },
  "home.round": {
    group: "Home page",
    label: "Application round notice",
    hint: "For example: Spring round is open. Apply by 31 March. Leave empty to hide it.",
    optional: true,
    max: 120,
    value: "",
  },
  "home.doTitle": { group: "Home page", label: "What you'll do: heading", max: 60, value: "What you'll actually do" },
  "home.doLead": {
    group: "Home page",
    label: "What you'll do: introduction",
    long: true,
    max: 240,
    value: "No shadowing and no coffee runs. From your first month you own part of a project, with a team leader who has done it before.",
  },
  "home.pathTitle": { group: "Home page", label: "Leadership path: heading", max: 60, value: "Your leadership path" },
  "home.pathLead": {
    group: "Home page",
    label: "Leadership path: introduction",
    long: true,
    max: 240,
    value: "Most members take on more responsibility every term. Each step is a choice, and each one is backed by training and a coach.",
  },
  "home.eventsTitle": { group: "Home page", label: "Events: heading", max: 60, value: "Where it all comes together" },
  "home.eventsLead": {
    group: "Home page",
    label: "Events: introduction",
    long: true,
    max: 240,
    value: "Members from both committees meet at national events throughout the year.",
  },
  "home.quotesTitle": { group: "Home page", label: "Member quotes: heading", max: 60, value: "In our members' words" },
  "home.quotesLead": { group: "Home page", label: "Member quotes: introduction", max: 160, value: "Shared by members who agreed to have their names here." },
  "home.faqTitle": { group: "Home page", label: "Questions: heading", max: 60, value: "Before you apply" },
  "home.ctaTitle": { group: "Home page", label: "Closing call to apply: heading", max: 60, value: "Applications are open" },
  "home.ctaLead": { group: "Home page", label: "Closing call to apply: text", max: 160, value: "It takes about five minutes." },
  "footer.tagline": { group: "Footer and contact", label: "Footer line", max: 80, value: "Activating youth leadership since 1948." },
  "site.contactEmail": {
    group: "Footer and contact",
    label: "Contact email",
    hint: "Shown wherever the site says contact us.",
    email: true,
    max: 120,
    value: CONTACT_EMAIL,
  },
} satisfies Record<string, TextDef>;

export type PageTextKey = keyof typeof PAGE_TEXT;
export type PageText = Record<PageTextKey, string>;

export const PAGE_TEXT_KEYS = Object.keys(PAGE_TEXT) as PageTextKey[];

export function isPageTextKey(key: string): key is PageTextKey {
  return Object.hasOwn(PAGE_TEXT, key);
}
