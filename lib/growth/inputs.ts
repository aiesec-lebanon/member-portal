import { z } from "zod";

import { AIM_KEYS, GOAL_STATUS_KEYS, LEARNING_KIND_KEYS, QUALITY_LEVEL_KEYS } from "@/lib/growth/values";
import { optional, requiredText, tooLong } from "@/lib/forms";
import { webLink } from "@/lib/meetings/inputs";

const level = z.enum(QUALITY_LEVEL_KEYS, { error: "Pick one." });

// The due date must fall in the term; from and to are YYYY-MM-DD in Beirut.
export const goalSchema = (from: string, to: string) =>
  z
    .object({
      title: requiredText(120),
      measure: optional(z.string().trim().max(200, tooLong(200))),
      dueOn: optional(z.iso.date("Use a full date.")),
      status: z.enum(GOAL_STATUS_KEYS, { error: "Pick a status." }).default("NOT_STARTED"),
      note: optional(z.string().trim().max(300, tooLong(300))),
    })
    .superRefine((g, ctx) => {
      if (g.dueOn && (g.dueOn < from || g.dueOn >= to)) ctx.addIssue({ code: "custom", path: ["dueOn"], message: "Pick a day in this term." });
    })
    .transform((g) => ({ ...g, measure: g.measure ?? null, note: g.note ?? null, dueOn: g.dueOn ? new Date(g.dueOn) : null }));
export type GoalInput = z.output<ReturnType<typeof goalSchema>>;

export const goalStatusSchema = z.object({
  status: z.enum(GOAL_STATUS_KEYS, { error: "Pick a status." }),
  note: optional(z.string().trim().max(300, tooLong(300))),
});

export const reviewPartSchema = (leader: boolean) =>
  z
    .object({
      wentWell: requiredText(1000),
      workOn: requiredText(1000),
      nextSteps: optional(z.string().trim().max(1000, tooLong(1000))),
      activatingLeadership: level,
      demonstratingIntegrity: level,
      enjoyingParticipation: level,
      livingDiversity: level,
      strivingForExcellence: level,
      actingSustainably: level,
    })
    .transform((p) => ({ ...p, nextSteps: leader ? (p.nextSteps ?? null) : null }));
export type ReviewPartInput = z.output<ReturnType<typeof reviewPartSchema>>;

export const reviewStartSchema = z.object({
  personId: z.coerce.number().int().positive(),
  kind: z.enum(["MID", "END"], { error: "Pick a review." }),
});

// today is Beirut's date as YYYY-MM-DD: learning is recorded after it happens.
export const learningSchema = (today: string) =>
  z
    .object({
      kind: z.enum(LEARNING_KIND_KEYS, { error: "Pick what it was." }),
      title: requiredText(120),
      organiser: optional(z.string().trim().max(120, tooLong(120))),
      on: z.iso.date("Use a full date."),
      link: optional(webLink),
      takeaway: optional(z.string().trim().max(500, tooLong(500))),
    })
    .superRefine((l, ctx) => {
      if (l.on > today) ctx.addIssue({ code: "custom", path: ["on"], message: "Pick today or an earlier day." });
    })
    .transform((l) => ({ ...l, organiser: l.organiser ?? null, link: l.link ?? null, takeaway: l.takeaway ?? null, on: new Date(l.on) }));
export type LearningInput = z.output<ReturnType<typeof learningSchema>>;

export const planSchema = z
  .object({
    aim: z.enum(AIM_KEYS, { error: "Pick one." }),
    function: optional(z.string().trim().max(60, tooLong(60))),
    why: optional(z.string().trim().max(500, tooLong(500))),
  })
  .transform((p) => ({ ...p, function: p.function ?? null, why: p.why ?? null }));
export type PlanInput = z.output<typeof planSchema>;
