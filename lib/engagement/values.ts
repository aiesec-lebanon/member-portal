import type { AiesecValue } from "@/lib/generated/prisma/enums";

// AIESEC's six values, as members know them.
export const VALUES: Record<AiesecValue, string> = {
  ACTIVATING_LEADERSHIP: "Activating leadership",
  DEMONSTRATING_INTEGRITY: "Demonstrating integrity",
  ENJOYING_PARTICIPATION: "Enjoying participation",
  LIVING_DIVERSITY: "Living diversity",
  STRIVING_FOR_EXCELLENCE: "Striving for excellence",
  ACTING_SUSTAINABLY: "Acting sustainably",
};

export const VALUE_KEYS = Object.keys(VALUES) as [AiesecValue, ...AiesecValue[]];

export const PULSE_QUESTION = "How are you finding AIESEC right now?";
export const PULSE_SCALE = ["Not good", "Could be better", "Okay", "Good", "Great"] as const;
