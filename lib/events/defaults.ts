import type { EventKind, EventPart } from "@/lib/generated/prisma/enums";

export const KINDS: Record<EventKind, string> = {
  CONFERENCE: "Conference",
  TRAINING: "Training",
  SOCIAL: "Social",
  INFO_SESSION: "Info session",
  PARTNER: "Partner event",
  OTHER: "Other",
};

export const PARTS: Record<EventPart, string> = { ATTENDED: "Attended", ORGANISED: "Organised", FACILITATED: "Facilitated" };
