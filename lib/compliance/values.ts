import type { CaseKind, CaseOutcome, CaseStatus } from "@/lib/generated/prisma/enums";

export type { CaseKind, CaseOutcome, CaseStatus };

export const CASE_KINDS: Record<CaseKind, string> = {
  CONDUCT: "Behaviour towards others",
  HARASSMENT: "Harassment or discrimination",
  SAFETY: "Safety or wellbeing",
  MONEY: "Money or property",
  PERSONAL_DATA: "Personal data",
  OTHER: "Something else",
};
export const CASE_KIND_KEYS = Object.keys(CASE_KINDS) as [CaseKind, ...CaseKind[]];

export const CASE_STATUS: Record<CaseStatus, string> = { OPEN: "New", ACTIVE: "Being handled", CLOSED: "Closed" };
// What the person who raised it sees.
export const SENT_STATUS: Record<CaseStatus, string> = { OPEN: "Received", ACTIVE: "Being handled", CLOSED: "Closed" };

export const CASE_OUTCOMES: Record<CaseOutcome, string> = {
  NO_ACTION: "No action needed",
  SUPPORT: "Support or guidance given",
  WARNING: "Warning given",
  REMOVED: "Removed from a role or AIESEC",
  REFERRED: "Referred outside AIESEC",
  OTHER: "Something else",
};
export const CASE_OUTCOME_KEYS = Object.keys(CASE_OUTCOMES) as [CaseOutcome, ...CaseOutcome[]];

export const POLICY_AUDIENCES = { ALL: "Every member", LEADERS: "Team leaders and above" } as const;
export type PolicyAudience = keyof typeof POLICY_AUDIENCES;

export const CONCERNS_PER_DAY = 5;
