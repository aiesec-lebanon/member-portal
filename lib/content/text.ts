import { CONTACT_EMAIL } from "@/lib/site";

export type TextDef = {
  group: string;
  label: string;
  hint?: string;
  max: number;
  long?: boolean;
  email?: boolean;
  formLink?: boolean;
  optional?: boolean;
  value: string;
};

// Single pieces of page text. The value here is the default until an admin changes it.
export const PAGE_TEXT = {
  "home.heroTitle": {
    group: "Home page",
    label: "Headline",
    hint: "Put *stars* around words to highlight them.",
    max: 80,
    value: "Lead with *purpose*, starting at your university",
  },
  "home.heroLead": {
    group: "Home page",
    label: "Introduction",
    long: true,
    max: 300,
    value:
      "Join AIESEC in Lebanon. Run real projects with a team and grow as a leader while you study.",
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
    value: "Take on more each term if you want to, with training and a coach at every step.",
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
  "home.faqTitle": { group: "Home page", label: "Questions: heading", max: 60, value: "Before you apply" },
  "home.ctaTitle": { group: "Home page", label: "Closing call to apply: heading", max: 60, value: "Applications are open" },
  "home.ctaLead": { group: "Home page", label: "Closing call to apply: text", max: 160, value: "It takes about five minutes." },
  "apply.formLink": {
    group: "Apply page",
    label: "Application form link",
    hint: "The link from Share in AIESEC Forms, like https://forms.aieseclb.org/f/apply. Until it is set, the apply page shows the old form.",
    optional: true,
    formLink: true,
    max: 120,
    value: "",
  },
  "apply.round": {
    group: "Apply page",
    label: "Application round notice",
    hint: "Shown on the home and apply pages. Leave empty to show the open round and its closing date.",
    optional: true,
    max: 120,
    value: "",
  },
  "apply.nextTitle": { group: "Apply page", label: "What happens next: heading", max: 60, value: "What happens next" },
  "apply.step1Title": { group: "Apply page", label: "Step 1: heading", max: 60, value: "We reply within two weeks" },
  "apply.step1Text": { group: "Apply page", label: "Step 1: text", max: 160, value: "Someone from AIESEC at your university emails you to book a time." },
  "apply.step2Title": { group: "Apply page", label: "Step 2: heading", max: 60, value: "A short conversation" },
  "apply.step2Text": { group: "Apply page", label: "Step 2: text", max: 160, value: "About 20 minutes, on campus or online. Some committees send a short task first." },
  "apply.step3Title": { group: "Apply page", label: "Step 3: heading", max: 60, value: "Meet your team" },
  "apply.step3Text": { group: "Apply page", label: "Step 3: text", max: 160, value: "If it is a match, you join a team and a welcome session at your committee." },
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
