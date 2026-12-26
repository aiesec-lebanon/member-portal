import type { ContentSection } from "@/lib/generated/prisma/enums";

export type FieldDef = { label: string; hint?: string; max: number; long?: boolean };

export type SectionDef = {
  section: ContentSection;
  tab: string;
  label: string;
  noun: string;
  title: FieldDef;
  body?: FieldDef;
  note?: FieldDef;
  photo?: boolean;
};

// The lists on the public site, in the order they appear there.
export const SECTIONS: SectionDef[] = [
  {
    section: "STAT",
    tab: "numbers",
    label: "Numbers",
    noun: "number",
    title: { label: "Number", hint: "For example 2 or 100+", max: 8 },
    body: { label: "What it counts", max: 60 },
  },
  {
    section: "ACTIVITY",
    tab: "activities",
    label: "What you'll do",
    noun: "activity",
    title: { label: "Heading", max: 60 },
    body: { label: "Description", max: 200, long: true },
    photo: true,
  },
  {
    section: "PATH_STEP",
    tab: "path",
    label: "Leadership path",
    noun: "step",
    title: { label: "Role", max: 40 },
    body: { label: "What they do", max: 80 },
    note: { label: "When", hint: "For example Elected each year", max: 40 },
  },
  {
    section: "EVENT",
    tab: "events",
    label: "Events",
    noun: "event",
    title: { label: "Name", max: 60 },
    note: { label: "How often", hint: "For example Twice a year", max: 40 },
    body: { label: "Description", max: 200, long: true },
    photo: true,
  },
  {
    section: "FAQ",
    tab: "questions",
    label: "Questions",
    noun: "question",
    title: { label: "Question", max: 100 },
    body: { label: "Answer", max: 400, long: true },
  },
  {
    section: "UNIVERSITY",
    tab: "universities",
    label: "Universities",
    noun: "university",
    title: { label: "Full name", max: 80 },
    note: { label: "Short name", hint: "For example LAU", max: 12 },
  },
];

export function sectionByTab(tab: string) {
  return SECTIONS.find((s) => s.tab === tab) ?? null;
}

export function sectionDef(section: ContentSection) {
  const def = SECTIONS.find((s) => s.section === section);
  if (!def) throw new Error(`Unknown section ${section}`);
  return def;
}
