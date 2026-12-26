import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import { log } from "@/lib/log";

const SEND_TIMEOUT_MS = 10_000;

export type Application = { name: string; email: string; phone: string; university: string; birthday: string; keepForNextRound: boolean };

// "14/05/2005", "14 / 05 / 2005", "14-05-2005" or "14.05.2005" become "2005-05-14".
export function parseBirthday(value: string, today = new Date()): string | null {
  const match = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1) return null;
  const age = today.getUTCFullYear() - year;
  if (date > today || age > 100) return null;
  return date.toISOString().slice(0, 10);
}

export function applicationSchema(universities: string[], today = new Date()) {
  return z.object({
    name: z.string().trim().min(3, "Enter your full name.").max(100, "Keep your name to 100 characters."),
    email: z.string().trim().max(200).pipe(z.email("Enter a full email address, like maya@lau.edu")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s()-]{8,25}$/, "Enter a phone number, like +961 3 123 456"),
    university: z.string().refine((u) => universities.includes(u), "Choose your university."),
    birthday: z
      .string()
      .transform((v) => parseBirthday(v, today) ?? "")
      .refine(Boolean, "Enter your date of birth as DD / MM / YYYY."),
    keepForNextRound: z
      .literal("on")
      .optional()
      .transform((v) => v === "on"),
    // A hidden field people never see; bots fill it.
    website: z.string().optional(),
  });
}

export async function sendApplication(application: Application): Promise<boolean> {
  try {
    const response = await fetch(env().GOOGLE_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(application),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) log.error("apply.send_failed", { status: response.status });
    return response.ok;
  } catch (error) {
    log.error("apply.send_failed", { error });
    return false;
  }
}
