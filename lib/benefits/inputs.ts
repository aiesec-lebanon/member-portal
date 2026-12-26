import { z } from "zod";

import { optional, requiredText, tooLong } from "@/lib/forms";
import type { OfferCategory } from "@/lib/generated/prisma/enums";

import { CATEGORY_KEYS } from "./categories";

export type OfferInput = {
  partner: string;
  title: string;
  details: string;
  code: string | null;
  howToRedeem: string;
  link: string | null;
  category: OfferCategory;
  officeId: number | null;
  expiresOn: Date | null;
};

export const offerSchema: z.ZodType<OfferInput> = z.object({
  partner: requiredText(60),
  title: requiredText(80),
  details: z
    .string()
    .trim()
    .max(400, tooLong(400))
    .optional()
    .transform((v) => v ?? ""),
  code: optional(z.string().trim().max(40, tooLong(40))),
  howToRedeem: requiredText(300),
  // https only, so a link can never run script or send members to an unencrypted page.
  link: optional(z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: "Use a full web address that starts with https://" }).max(300, tooLong(300))),
  category: z.enum(CATEGORY_KEYS, { error: "Pick a category." }),
  officeId: optional(z.coerce.number().int().positive()),
  expiresOn: optional(z.iso.date("Use a full date.")).transform((d) => (d ? new Date(d) : null)),
});
