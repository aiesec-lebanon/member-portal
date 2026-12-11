import { z } from "zod";

import { CONSENT_VERSIONS } from "./consent";
import { PHOTOS, type PhotoKey } from "./photos";
import type { FieldDef, SectionDef } from "./sections";
import { PAGE_TEXT, PAGE_TEXT_KEYS, type PageText } from "./text";

const EMPTY = "This can't be empty.";
const tooLong = (max: number) => `Keep it to ${max} characters or fewer.`;

const text = (max: number) => z.string().trim().min(1, EMPTY).max(max, tooLong(max));
const blank = z.unknown().optional().transform(() => "");
const field = (def?: FieldDef) => (def ? text(def.max) : blank);
// An empty or missing answer is null.
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v === undefined ? null : v), schema.nullable());

const intent = z.enum(["publish", "draft"], { error: "Choose to publish or save as a draft." });

export type ItemInput = { title: string; body: string; note: string; image: PhotoKey | null; visible: boolean };

export function itemSchema(def: SectionDef): z.ZodType<ItemInput> {
  const photo = optional(z.enum(Object.keys(PHOTOS) as [PhotoKey, ...PhotoKey[]], { error: "Pick a photo from the list." }));
  return z
    .object({ title: field(def.title), body: field(def.body), note: field(def.note), image: def.photo ? photo : z.unknown().optional().transform(() => null), intent })
    .transform(({ intent, ...item }) => ({ ...item, visible: intent === "publish" }));
}

export type QuoteInput = {
  quote: string;
  displayName: string;
  role: string;
  officeId: number | null;
  consentGivenOn: Date | null;
  consentVersion: string | null;
  visible: boolean;
};

// Today in UTC plus a day, so a date typed in Beirut is never "in the future".
const latestConsentDate = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export const quoteSchema: z.ZodType<QuoteInput> = z
  .object({
    quote: text(280),
    displayName: text(40),
    role: text(60),
    officeId: optional(z.coerce.number().int().positive()),
    consentGivenOn: optional(z.iso.date("Use a full date.").refine((d) => d <= latestConsentDate(), "This date is in the future.")),
    consentVersion: optional(z.enum(CONSENT_VERSIONS.map((v) => v.id) as [string, ...string[]], { error: "Pick a wording from the list." })),
    consentConfirmed: z.literal("on").optional(),
    intent,
  })
  .superRefine((q, ctx) => {
    const started = q.consentGivenOn || q.consentVersion || q.consentConfirmed;
    if (started || q.intent === "publish") {
      if (!q.consentGivenOn) ctx.addIssue({ code: "custom", path: ["consentGivenOn"], message: "Add the date they agreed." });
      if (!q.consentVersion) ctx.addIssue({ code: "custom", path: ["consentVersion"], message: "Pick the wording they agreed to." });
      if (!q.consentConfirmed) ctx.addIssue({ code: "custom", path: ["consentConfirmed"], message: "Confirm they agreed in writing." });
    }
  })
  .transform((q) => ({
    quote: q.quote,
    displayName: q.displayName,
    role: q.role,
    officeId: q.officeId,
    consentGivenOn: q.consentGivenOn ? new Date(`${q.consentGivenOn}T00:00:00Z`) : null,
    consentVersion: q.consentVersion,
    visible: q.intent === "publish",
  }));

export const pageTextSchema: z.ZodType<PageText> = z.object(
  Object.fromEntries(
    PAGE_TEXT_KEYS.map((key) => {
      const def: { max: number; optional?: boolean; email?: boolean } = PAGE_TEXT[key];
      const base = z.string().trim().max(def.max, tooLong(def.max));
      if (def.email) return [key, base.pipe(z.email("Use a full email address."))];
      return [key, def.optional ? base : base.min(1, EMPTY)];
    }),
  ) as Record<keyof PageText, z.ZodType<string>>,
) as z.ZodType<PageText>;
