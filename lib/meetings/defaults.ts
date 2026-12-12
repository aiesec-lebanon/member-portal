import type { AttendanceMark, Audience, AwayReason, HourCategory, MeetingKind } from "@/lib/generated/prisma/enums";

export const KINDS: Record<MeetingKind, string> = {
  GENERAL_ASSEMBLY: "General assembly",
  TEAM: "Team meeting",
  LEADERSHIP: "Leadership meeting",
  TRAINING: "Training",
  EVENT: "Event",
  OTHER: "Other",
};

export const AUDIENCES: Record<Audience, string> = { ALL: "Whole committee", TEAM: "One team", LEADERS: "Leaders" };

export const MARKS: Record<AttendanceMark, string> = { PRESENT: "Present", LATE: "Late", EXCUSED: "Excused", ABSENT: "Absent" };

export const CATEGORIES: Record<HourCategory, string> = { PROJECT: "Project", EVENT: "Event", TRAINING: "Training", ADMIN: "Admin", OTHER: "Other" };

export const REASONS: Record<AwayReason, string> = { EXAMS: "Exams", TRAVEL: "Travel", PERSONAL: "Personal" };

export const REPEATS = { NONE: "Does not repeat", WEEKLY: "Weekly", FORTNIGHTLY: "Every two weeks", MONTHLY: "Monthly" } as const;
