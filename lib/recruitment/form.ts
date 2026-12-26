import { z } from "zod";

// What AIESEC Forms posts: a test when the webhook is set up, then one event per response.
const answer = z.object({ fieldId: z.string(), label: z.string(), type: z.string(), value: z.unknown() });

const responseEvent = z.object({
  event: z.literal("response.created"),
  responseId: z.string().min(1).max(100),
  submittedAt: z.iso.datetime({ offset: true }),
  answers: z.array(answer).max(200),
});

const testEvent = z.object({ event: z.literal("test") });

export const formsEvent = z.discriminatedUnion("event", [responseEvent, testEvent]);
export type FormsEvent = z.infer<typeof formsEvent>;
type Answer = z.infer<typeof answer>;

export type OtherAnswer = { label: string; value: string };

export type ReceivedApplication = {
  responseId: string;
  submittedAt: Date;
  fullName: string;
  email: string | null;
  phone: string | null;
  birthday: Date | null;
  university: string | null;
  fieldOfStudy: string | null;
  area: string | null;
  motivation: string | null;
  cvUrl: string | null;
  keep: boolean;
  otherAnswers: OtherAnswer[];
};

const MAX_TEXT = 4000;
const MAX_SHORT = 200;

const words = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function text(value: unknown, max = MAX_TEXT): string | null {
  let out: string;
  if (typeof value === "string") out = value;
  else if (typeof value === "number" || typeof value === "boolean") out = String(value);
  else if (Array.isArray(value)) out = value.map((v) => (v && typeof v === "object" && "url" in v ? String(v.url) : String(v))).join(", ");
  else if (value && typeof value === "object") out = Object.entries(value).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`).join("; ");
  else return null;
  out = out.trim();
  return out ? out.slice(0, max) : null;
}

function birthday(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Only a web link may become a link on the applicant page.
function webLink(value: unknown): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  const raw = first && typeof first === "object" && "url" in first ? first.url : first;
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

type Field = Exclude<keyof ReceivedApplication, "responseId" | "submittedAt" | "otherAnswers" | "keep">;

// Matched by the question titles in the setup guide, then by question type.
const BY_LABEL: Record<string, Field> = {
  "full name": "fullName",
  name: "fullName",
  email: "email",
  "email address": "email",
  phone: "phone",
  "phone number": "phone",
  "date of birth": "birthday",
  birthday: "birthday",
  university: "university",
  "field of study": "fieldOfStudy",
  "which area interests you most": "area",
  "area of interest": "area",
  "why do you want to join aiesec": "motivation",
  cv: "cvUrl",
};
const BY_TYPE: Record<string, Field> = { email: "email", phone: "phone", date: "birthday", file_upload: "cvUrl" };
const NOT_ANSWERS = new Set(["consent", "statement"]);

function fieldFor(a: Answer, taken: Set<Field>): Field | null {
  const byLabel = BY_LABEL[words(a.label)];
  if (byLabel && !taken.has(byLabel)) return byLabel;
  const byType = BY_TYPE[a.type];
  return byType && !taken.has(byType) && !BY_LABEL[words(a.label)] ? byType : null;
}

export function readApplication(event: Extract<FormsEvent, { event: "response.created" }>): ReceivedApplication {
  const found: Partial<Record<Field, unknown>> = {};
  const taken = new Set<Field>();
  const otherAnswers: OtherAnswer[] = [];
  let keep = false;

  for (const a of event.answers) {
    if (a.type === "consent" && words(a.label).startsWith("keep")) {
      keep = a.value === true;
      continue;
    }
    const field = fieldFor(a, taken);
    if (field) {
      taken.add(field);
      found[field] = a.value;
      continue;
    }
    const value = NOT_ANSWERS.has(a.type) ? null : text(a.value);
    if (value) otherAnswers.push({ label: a.label.slice(0, MAX_SHORT), value });
  }

  return {
    responseId: event.responseId,
    submittedAt: new Date(event.submittedAt),
    fullName: text(found.fullName, MAX_SHORT) ?? "Name missing",
    email: text(found.email, MAX_SHORT)?.toLowerCase() ?? null,
    phone: text(found.phone, 40),
    birthday: birthday(found.birthday),
    university: text(found.university, MAX_SHORT),
    fieldOfStudy: text(found.fieldOfStudy, MAX_SHORT),
    area: text(found.area, MAX_SHORT),
    motivation: text(found.motivation),
    cvUrl: webLink(found.cvUrl),
    keep,
    otherAnswers: otherAnswers.slice(0, 50),
  };
}
