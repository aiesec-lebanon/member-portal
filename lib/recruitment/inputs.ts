import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";
import { TIME_ZONE } from "@/lib/format";

const webLink = z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: "Use a full web address that starts with https://" }).max(500, tooLong(500));

export const nameSchema = (max: number) => z.object({ name: requiredText(max) });

export const taskSchema = z
  .object({
    enabled: z.literal("on").optional().transform(Boolean),
    task: optional(z.string().trim().max(1000, tooLong(1000))),
    dueDays: optional(z.coerce.number({ error: "Use a number of days." }).int("Use a whole number of days.").min(1, "Use 1 to 60 days.").max(60, "Use 1 to 60 days.")),
  })
  .superRefine((t, ctx) => {
    if (t.enabled && !t.task) ctx.addIssue({ code: "custom", path: ["task"], message: "Write the task, or switch it off." });
  })
  .transform((t) => (t.enabled ? t : { ...t, task: t.task ?? null, dueDays: t.dueDays ?? null }));

export const emailSchema = z.object({ subject: requiredText(200), body: requiredText(5000) });

export const roundSchema = z
  .object({
    name: requiredText(40),
    opensOn: z.iso.date("Use a full date."),
    closesOn: z.iso.date("Use a full date."),
  })
  .refine((r) => r.closesOn >= r.opensOn, { path: ["closesOn"], message: "Close on or after the day it opens." })
  .transform((r) => ({ name: r.name, opensOn: new Date(r.opensOn), closesOn: new Date(r.closesOn) }));

export const taskLinkSchema = z.object({ taskLink: optional(webLink) });

// A time typed on a form is Beirut time.
export function beirutTime(local: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const asUtc = new Date(`${local}:00Z`);
  if (Number.isNaN(asUtc.getTime())) return null;
  const offset = (at: Date) => {
    const name = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
    const [, sign, h, m] = name.match(/GMT([+-])(\d{2}):(\d{2})/) ?? [null, "+", "00", "00"];
    return (sign === "-" ? -1 : 1) * (Number(h) * 60 + Number(m)) * 60_000;
  };
  const guess = new Date(asUtc.getTime() - offset(asUtc));
  return new Date(asUtc.getTime() - offset(guess));
}

// The value a datetime-local input shows for a time, in Beirut.
export function beirutInput(date: Date | null): string {
  if (!date) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export const scheduleSchema = z.object({
  interviewAt: optional(z.string().transform((v, ctx) => beirutTime(v) ?? (ctx.addIssue({ code: "custom", message: "Use a full date and time." }), z.NEVER))),
});

export const scorecardSchema = z.object({ note: optional(z.string().trim().max(2000, tooLong(2000))) });

