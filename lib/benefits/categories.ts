import type { OfferCategory } from "@/lib/generated/prisma/enums";

export type { OfferCategory };

// Images are optional: until a file exists, the page shows the category's icon.
export const CATEGORIES: Record<OfferCategory, { label: string; image: string }> = {
  FOOD: { label: "Food and drinks", image: "/images/benefits/food.jpeg" },
  LEARNING: { label: "Learning", image: "/images/benefits/learning.jpeg" },
  TRAVEL: { label: "Travel", image: "/images/benefits/travel.jpeg" },
  HEALTH: { label: "Health and fitness", image: "/images/benefits/health.jpeg" },
  SHOPPING: { label: "Shopping", image: "/images/benefits/shopping.jpeg" },
  SERVICES: { label: "Services", image: "/images/benefits/services.jpeg" },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [OfferCategory, ...OfferCategory[]];

export const isCategory = (value: unknown): value is OfferCategory => CATEGORY_KEYS.includes(value as OfferCategory);
