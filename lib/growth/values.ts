import type { GoalStatus, LearningKind, NextTermAim, QualityLevel, ReviewKind } from "@/lib/generated/prisma/enums";

export type { GoalStatus, QualityLevel, ReviewKind };

export const MAX_GOALS = 5;

export const GOAL_STATUS: Record<GoalStatus, string> = {
  NOT_STARTED: "Not started",
  ON_TRACK: "On track",
  AT_RISK: "At risk",
  DONE: "Done",
  DROPPED: "Dropped",
};
export const GOAL_STATUS_KEYS = Object.keys(GOAL_STATUS) as [GoalStatus, ...GoalStatus[]];

export const REVIEW_KIND: Record<ReviewKind, string> = { MID: "Mid-term review", END: "End-of-term review" };

// AIESEC's four leadership qualities, as review_parts columns.
export const QUALITIES = [
  { key: "selfAware", label: "Self-aware", hint: "Knows their strengths and values, and what they need to grow." },
  { key: "solutionOriented", label: "Solution-oriented", hint: "Turns problems into next steps." },
  { key: "empoweringOthers", label: "Empowering others", hint: "Helps the people around them do their best." },
  { key: "worldCitizen", label: "World citizen", hint: "Cares about the world and acts on it." },
] as const;
export type QualityKey = (typeof QUALITIES)[number]["key"];

export const QUALITY_LEVEL: Record<QualityLevel, string> = { STRENGTH: "Strength", GROWING: "Growing", FOCUS: "Focus next" };
export const QUALITY_LEVEL_KEYS = Object.keys(QUALITY_LEVEL) as [QualityLevel, ...QualityLevel[]];

export const LEARNING_KIND: Record<LearningKind, string> = { CONFERENCE: "Conference", COURSE: "Course", WORKSHOP: "Workshop", OTHER: "Other" };
export const LEARNING_KIND_KEYS = Object.keys(LEARNING_KIND) as [LearningKind, ...LearningKind[]];

export const AIMS: Record<NextTermAim, string> = {
  STAY: "Stay in my team",
  LEAD_TEAM: "Lead a team",
  LCVP: "Be an LCVP",
  LCP: "Be the LCP",
  MC: "Join the MC",
  NOT_SURE: "Not sure yet",
  STEP_BACK: "Step back from AIESEC",
};
export const AIM_KEYS = Object.keys(AIMS) as [NextTermAim, ...NextTermAim[]];
export const LEAD_AIMS: readonly NextTermAim[] = ["LCP", "LCVP", "LEAD_TEAM", "MC"];
