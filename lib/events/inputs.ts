import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";
import { webLink } from "@/lib/meetings/inputs";
import { beirutTime } from "@/lib/recruitment/inputs";

import { MAX_DAYS } from "./rules";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 18:30.");

// An empty end date means the same day.
const times = (e: { date: string; from: string; endDate: string | null; to: string }) => ({
  startsAt: beirutTime(`${e.date}T${e.from}`)!,
  endsAt: beirutTime(`${e.endDate ?? e.date}T${e.to}`)!,
});

export const eventSchema = z
  .object({
    title: requiredText(120),
    kind: z.enum(["CONFERENCE", "TRAINING", "SOCIAL", "INFO_SESSION", "PARTNER", "OTHER"], { error: "Pick a kind." }),
    officeId: z.coerce.number({ error: "Pick who hosts it." }).int().positive("Pick who hosts it."),
    date: z.iso.date("Use a full date."),
    from: time,
    endDate: optional(z.iso.date("Use a full date.")),
    to: time,
    place: optional(z.string().trim().max(200, tooLong(200))),
    link: optional(webLink),
    about: optional(z.string().trim().max(5000, tooLong(5000))),
  })
  .superRefine((e, ctx) => {
    const { startsAt, endsAt } = times(e);
    if (endsAt <= startsAt) ctx.addIssue({ code: "custom", path: ["to"], message: "End after it starts." });
    else if (endsAt.getTime() - startsAt.getTime() > MAX_DAYS * 86_400_000) ctx.addIssue({ code: "custom", path: ["endDate"], message: `Keep it to ${MAX_DAYS} days or fewer.` });
    if (!e.place && !e.link) ctx.addIssue({ code: "custom", path: ["place"], message: "Add a place or a link." });
  })
  .transform(({ date, from, endDate, to, ...e }) => ({ ...e, ...times({ date, from, endDate, to }) }));
export type EventInput = z.output<typeof eventSchema>;

export const partSchema = z.enum(["ATTENDED", "ORGANISED", "FACILITATED"]);
