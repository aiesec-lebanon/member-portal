import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";
import { beirutTime } from "@/lib/recruitment/inputs";

import { MAX_SERIES, seriesDates } from "./series";

export const webLink = z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: "Use a full web address that starts with https://" }).max(500, tooLong(500));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 18:30.");

export const meetingSchema = z
  .object({
    title: requiredText(120),
    kind: z.enum(["GENERAL_ASSEMBLY", "TEAM", "LEADERSHIP", "TRAINING", "EVENT", "OTHER"], { error: "Pick a kind." }),
    date: z.iso.date("Use a full date."),
    from: time,
    to: time,
    place: optional(z.string().trim().max(200, tooLong(200))),
    link: optional(webLink),
    audience: z.enum(["ALL", "TEAM", "LEADERS"], { error: "Pick who is expected." }),
    team: optional(z.string().trim().max(80)),
    agenda: optional(z.string().trim().max(5000, tooLong(5000))),
    repeat: z.enum(["NONE", "WEEKLY", "FORTNIGHTLY", "MONTHLY"]).default("NONE"),
    ends: z.enum(["ON", "AFTER"]).default("AFTER"),
    until: optional(z.iso.date("Use a full date.")),
    times: optional(z.coerce.number({ error: `Use 2 to ${MAX_SERIES}.` }).int(`Use 2 to ${MAX_SERIES}.`).min(2, `Use 2 to ${MAX_SERIES}.`).max(MAX_SERIES, `Use 2 to ${MAX_SERIES}.`)),
    scope: z.enum(["ONE", "LATER"]).default("ONE"),
  })
  .superRefine((m, ctx) => {
    if (m.to <= m.from) ctx.addIssue({ code: "custom", path: ["to"], message: "End after it starts." });
    if (m.repeat !== "NONE" && m.ends === "AFTER" && !m.times) ctx.addIssue({ code: "custom", path: ["times"], message: `Use 2 to ${MAX_SERIES}.` });
    if (m.repeat !== "NONE" && m.ends === "ON") {
      if (!m.until || m.until <= m.date) ctx.addIssue({ code: "custom", path: ["until"], message: "Pick a day after the first meeting." });
      else if (seriesDates(m.date, m.repeat, { until: m.until }).length > MAX_SERIES)
        ctx.addIssue({ code: "custom", path: ["until"], message: `That makes more than ${MAX_SERIES} meetings. Pick an earlier day.` });
    }
    if (m.audience === "TEAM" && !m.team) ctx.addIssue({ code: "custom", path: ["team"], message: "Pick the team." });
    if (!m.place && !m.link) ctx.addIssue({ code: "custom", path: ["place"], message: "Add a place or a link." });
  })
  .transform(({ date, from, to, repeat, ends, until, times, ...m }) => {
    const at = (day: string) => ({ startsAt: beirutTime(`${day}T${from}`)!, endsAt: beirutTime(`${day}T${to}`)! });
    const [, ...later] = seriesDates(date, repeat, ends === "ON" ? { until } : { times });
    return { ...m, team: m.audience === "TEAM" ? m.team : null, ...at(date), repeats: later.map(at) };
  });
export type MeetingInput = z.output<typeof meetingSchema>;

export const hoursSchema = z.object({
  workedOn: z.iso.date("Use a full date."),
  hours: z.coerce
    .number({ error: "Use a number of hours." })
    .min(0.5, "Use 0.5 to 12 hours.")
    .max(12, "Use 0.5 to 12 hours.")
    .refine((h) => Number.isInteger(h * 2), "Use whole or half hours."),
  what: requiredText(300),
  category: z.enum(["PROJECT", "EVENT", "TRAINING", "ADMIN", "OTHER"], { error: "Pick a kind of work." }),
});

export const awaySchema = z
  .object({
    startsOn: z.iso.date("Use a full date."),
    endsOn: z.iso.date("Use a full date."),
    reason: z.enum(["EXAMS", "TRAVEL", "PERSONAL"], { error: "Pick a reason." }),
    note: optional(z.string().trim().max(200, tooLong(200))),
  })
  .superRefine((a, ctx) => {
    if (a.endsOn < a.startsOn) ctx.addIssue({ code: "custom", path: ["endsOn"], message: "End on or after the first day." });
    else if ((Date.parse(a.endsOn) - Date.parse(a.startsOn)) / 86_400_000 > 366) ctx.addIssue({ code: "custom", path: ["endsOn"], message: "Keep it under a year." });
  })
  .transform((a) => ({ ...a, startsOn: new Date(a.startsOn), endsOn: new Date(a.endsOn) }));

export const declineSchema = z.object({ note: optional(z.string().trim().max(300, tooLong(300))) });
