import type { JourneyKind, LeaveReason, TaskFor } from "@/lib/generated/prisma/enums";

export type TaskDefault = { title: string; details: string; link?: string; forWhom: TaskFor; dueDays: number };

// Every LC starts from these and edits its own copy.
export const DEFAULT_TASKS: Record<JourneyKind, TaskDefault[]> = {
  ONBOARDING: [
    { title: "Check your details", details: "Your phone, email and studies, so your team can reach you.", link: "/app/profile/details", forWhom: "MEMBER", dueDays: 3 },
    { title: "Add them to the team drive and group chat", details: "", forWhom: "MXP", dueDays: 3 },
    { title: "Pick a buddy", details: "Someone from the LC who has been around for a term or more.", forWhom: "MXP", dueDays: 5 },
    { title: "Join your team's group chat", details: "", forWhom: "MEMBER", dueDays: 5 },
    { title: "Read the AIESEC Way and the code of conduct", details: "", forWhom: "MEMBER", dueDays: 7 },
    { title: "Meet your buddy", details: "Coffee, a call, or after a meeting.", forWhom: "MEMBER", dueDays: 10 },
    { title: "First one-to-one with their team leader", details: "Expectations, first tasks and what they want to learn.", forWhom: "MXP", dueDays: 14 },
    { title: "Attend the local induction", details: "", forWhom: "MEMBER", dueDays: 30 },
  ],
  OFFBOARDING: [
    { title: "Remove them from drives, chats and tools", details: "", forWhom: "MXP", dueDays: 7 },
    { title: "Pass on files and passwords", details: "Move your files to the team drive and hand over shared accounts.", forWhom: "MEMBER", dueDays: 14 },
    { title: "Thank them", details: "A message, a certificate or a mention at the next meeting.", forWhom: "MXP", dueDays: 14 },
    { title: "Meet the next person in your role", details: "If they're known, walk them through your handover.", forWhom: "MEMBER", dueDays: 30 },
  ],
};

export const KINDS: Record<JourneyKind, string> = { ONBOARDING: "Onboarding", OFFBOARDING: "Offboarding" };

export const FOR_WHOM: Record<TaskFor, string> = { MEMBER: "Them", MXP: "MXP team" };

export const REASONS: Record<LeaveReason, string> = {
  STUDIES: "Studies",
  WORK: "Work",
  TIME: "Not enough time",
  EXPERIENCE: "The experience wasn't what I expected",
  MOVING: "Moving away",
  OTHER: "Something else",
};

// A first position that started this many days ago or less opens onboarding; a last one that ended, offboarding.
export const JOURNEY_WINDOW_DAYS = 60;
