import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";

// A full web address, or a page in the portal such as /app/profile/details.
const taskLink = z
  .string()
  .trim()
  .max(500, tooLong(500))
  .refine((v) => /^\/app(\/[\w-]+)+\/?(\?[\w\-=&]*)?$/.test(v) || z.url({ protocol: /^https$/, hostname: z.regexes.domain }).safeParse(v).success, {
    error: "Use a full web address that starts with https://, or a portal page that starts with /app/",
  });

export const setupTaskSchema = z.object({
  title: requiredText(120),
  details: z.string().trim().max(500, tooLong(500)).default(""),
  link: optional(taskLink),
  forWhom: z.enum(["MEMBER", "MXP"], { error: "Pick who does it." }),
  dueDays: z.coerce.number({ error: "Use a number of days." }).int("Use a whole number of days.").min(0, "Use 0 to 120 days.").max(120, "Use 0 to 120 days."),
});

export const surveySchema = z.object({
  reason: z.enum(["STUDIES", "WORK", "TIME", "EXPERIENCE", "MOVING", "OTHER"], { error: "Pick the main reason." }),
  recommend: z.coerce.number({ error: "Pick a number from 0 to 10." }).int().min(0, "Pick a number from 0 to 10.").max(10, "Pick a number from 0 to 10."),
  comment: z.string().trim().max(2000, tooLong(2000)).default(""),
});

export const handoverSchema = z.object({ body: z.string().trim().max(20000, tooLong(20000)).default("") });
