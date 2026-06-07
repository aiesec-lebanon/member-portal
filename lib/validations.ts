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

  consent: z.literal(true, {
    error: "You must consent before applying",
  }),
});

export type ApplicationSchema =
  z.infer<typeof applicationSchema>;