import { VALUES } from "@/lib/engagement/values";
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

// The LDM's six leadership qualities, as review_parts columns.
export const QUALITIES = [
  { key: "activatingLeadership", label: VALUES.ACTIVATING_LEADERSHIP, hint: "Leads by example and helps others lead." },
  { key: "demonstratingIntegrity", label: VALUES.DEMONSTRATING_INTEGRITY, hint: "Is honest and does what they say." },
  { key: "enjoyingParticipation", label: VALUES.ENJOYING_PARTICIPATION, hint: "Takes part with energy and brings others in." },
  { key: "livingDiversity", label: VALUES.LIVING_DIVERSITY, hint: "Welcomes different people and ideas." },
  { key: "strivingForExcellence", label: VALUES.STRIVING_FOR_EXCELLENCE, hint: "Aims high and keeps improving." },
  { key: "actingSustainably", label: VALUES.ACTING_SUSTAINABLY, hint: "Thinks about what lasts beyond their term." },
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
