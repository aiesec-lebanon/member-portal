import { z } from "zod";

import { CASE_KIND_KEYS, CASE_OUTCOME_KEYS } from "@/lib/compliance/values";
import { optional, requiredText, tooLong } from "@/lib/forms";
import { webLink } from "@/lib/meetings/inputs";

const ticked = z.preprocess((v) => v === "on" || v === "true", z.boolean());

export const policySchema = z.object({
  title: requiredText(120),
  body: requiredText(5000),
  link: optional(webLink),
  audience: z.enum(["ALL", "LEADERS"], { error: "Pick who must accept it." }),
  again: ticked,
});
export type PolicyInput = z.output<typeof policySchema>;

// today is Beirut's date as YYYY-MM-DD; offices are where this person may send it.
export const concernSchema = (today: string, offices: number[]) =>
  z.object({
    kind: z.enum(CASE_KIND_KEYS, { error: "Pick what it's about." }),
    what: requiredText(3000),
    happenedOn: optional(z.iso.date("Use a full date.").refine((d) => d <= today, "Pick today or an earlier day.")),
    involved: optional(z.string().trim().max(300, tooLong(300))),
    officeId: z.coerce.number({ error: "Pick who it goes to." }).refine((id) => offices.includes(id), "Pick who it goes to."),
    anonymous: ticked,
  });
export type ConcernInput = z.output<ReturnType<typeof concernSchema>>;

export const caseNoteSchema = z.object({ body: requiredText(2000) });

export const closeCaseSchema = z.object({
  outcome: z.enum(CASE_OUTCOME_KEYS, { error: "Pick the outcome." }),
  summary: requiredText(1000),
});

export const linkPersonSchema = z.object({
  personId: z.coerce.number({ error: "Pick someone." }).int("Pick someone.").positive("Pick someone."),
});
