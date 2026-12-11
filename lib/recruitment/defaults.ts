import type { EmailKind, StepKind } from "@/lib/generated/prisma/enums";

// What a committee starts with. Each LC can change all of it in Setup.
export const DEFAULT_STEPS: { kind: StepKind; name: string; enabled: boolean }[] = [
  { kind: "APPLIED", name: "Applied", enabled: true },
  { kind: "TASK", name: "Task", enabled: false },
  { kind: "STEP", name: "Interviewed", enabled: true },
  { kind: "DECISION", name: "Decision", enabled: true },
];

export const DEFAULT_CRITERIA = [
  "Skill Competence",
  "Problem-Solving & Structured Thinking",
  "Ownership",
  "Communication",
  "Team Fit",
  "Adaptability",
  "Motivation",
  "Professionalism",
];

export const SCALE = ["Weak", "Fair", "Good", "Strong"] as const;

export const OUTCOMES = [
  { key: "JOINED", label: "Joined" },
  { key: "NOT_SELECTED", label: "Not selected" },
  { key: "WITHDREW", label: "Withdrew" },
] as const;

export const PLACEHOLDERS = ["first name", "interview time", "interviewers", "task", "due date", "your name", "your role", "committee"] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

const SIGN_OFF = "{your name}\n{your role}, {committee}";

export const EMAILS: { kind: EmailKind; label: string; subject: string; body: string }[] = [
  {
    kind: "TASK",
    label: "Task",
    subject: "Your next step with {committee}",
    body: `Hi {first name},\n\nThanks for applying to {committee}. Before we meet, we'd like you to try a short task:\n\n{task}\n\nPlease send it by {due date}, as a reply to this email.\n\n${SIGN_OFF}`,
  },
  {
    kind: "INVITE",
    label: "Interview invite",
    subject: "Your interview with {committee}",
    body: `Hi {first name},\n\nThanks for applying to {committee}. We'd like to meet you on {interview time}, with {interviewers}.\n\nReply to this email if that time doesn't work.\n\n${SIGN_OFF}`,
  },
  {
    kind: "JOINED",
    label: "Joined",
    subject: "Welcome to {committee}",
    body: `Hi {first name},\n\nYou're in. Welcome to {committee}!\n\nWe'll write again soon about your team and the welcome session.\n\n${SIGN_OFF}`,
  },
  {
    kind: "NOT_SELECTED",
    label: "Not selected",
    subject: "Your application to {committee}",
    body: `Hi {first name},\n\nThank you for applying to {committee} and for your time with us. We can't offer you a place this round.\n\nYou're welcome to apply again in a later round.\n\n${SIGN_OFF}`,
  },
  {
    kind: "KEPT",
    label: "Kept for next round",
    subject: "Your application to {committee}",
    body: `Hi {first name},\n\nThank you for applying to {committee}. We can't offer you a place this round. As you asked, we'll keep your application and write to you when the next round opens.\n\n${SIGN_OFF}`,
  },
];

// A placeholder without a value stays as it is, so the sender sees what to fill in.
export function fillTemplate(template: string, values: Partial<Record<Placeholder, string | null>>): string {
  return template.replace(/\{([a-z ]+)\}/g, (match, name: string) => values[name as Placeholder] || match);
}

export function mailtoLink(to: string, subject: string, body: string): string {
  const address = to.replace(/[^\w.!$'*+\-^`{|}~@]/g, (c) => encodeURIComponent(c));
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
