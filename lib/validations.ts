import { z } from "zod";

export const applicationSchema = z.object({
  name: z
    .string()
    .min(3, "Please enter your full name"),

  email: z
    .string()
    .email("Please enter a valid email"),

  phone: z
    .string()
    .min(8, "Please enter a valid phone number"),

  university: z
    .string()
    .min(1, "Please select your university"),

  birthday: z
    .string()
    .min(1, "Birthday is required"),

  // Optional consent to keep the application for the next recruitment round (up to 12 months)
  keepForNextRound: z.boolean().optional(),

  // Hidden from people; a bot that fills it is refused
  website: z.string().max(0).optional(),
});

export type ApplicationSchema =
  z.infer<typeof applicationSchema>;
