import { z } from "zod";

import { VALUE_KEYS } from "@/lib/engagement/values";
import { optional, requiredText, tooLong } from "@/lib/forms";
import { webLink } from "@/lib/meetings/inputs";

export const ANNOUNCEMENT_DAYS = 60;

// today is Beirut's date as YYYY-MM-DD, so the end date can't be in the past or too far off.
export const announcementSchema = (today: string) =>
  z
    .object({
      title: requiredText(120),
      body: requiredText(1000),
      link: optional(webLink),
      audience: z.enum(["ALL", "TEAM", "LEADERS"], { error: "Pick who it's for." }),
      team: optional(z.string().trim().max(80)),
      endsOn: z.iso.date("Use a full date."),
    })
    .superRefine((a, ctx) => {
      if (a.audience === "TEAM" && !a.team) ctx.addIssue({ code: "custom", path: ["team"], message: "Pick the team." });
      const days = (Date.parse(a.endsOn) - Date.parse(today)) / 86_400_000;
      if (days < 0) ctx.addIssue({ code: "custom", path: ["endsOn"], message: "Pick today or a later day." });
      else if (days > ANNOUNCEMENT_DAYS) ctx.addIssue({ code: "custom", path: ["endsOn"], message: `Keep it within ${ANNOUNCEMENT_DAYS} days.` });
    })
    .transform((a) => ({ ...a, team: a.audience === "TEAM" ? a.team : null, endsOn: new Date(a.endsOn) }));
export type AnnouncementInput = z.output<ReturnType<typeof announcementSchema>>;

export const recognitionSchema = z.object({
  receiverId: z.coerce.number({ error: "Pick someone." }).int("Pick someone.").positive("Pick someone."),
  value: z.enum(VALUE_KEYS, { error: "Pick a value." }),
  message: requiredText(300),
});

export const checkInSchema = z.object({ note: requiredText(500) });

export const pulseSchema = z.object({
  days: z.coerce.number({ error: "Use 1 to 14 days." }).int("Use whole days.").min(1, "Use 1 to 14 days.").max(14, "Use 1 to 14 days."),
});

export const pulseAnswerSchema = z.object({
  score: z.coerce.number({ error: "Pick an answer." }).int("Pick an answer.").min(1, "Pick an answer.").max(5, "Pick an answer."),
  comment: optional(z.string().trim().max(500, tooLong(500))),
});
