import type { z } from "zod";

// What a form action hands back to the page when it can't save: one message per field, plus what was typed.
export type FormState = { errors: Record<string, string>; values: Record<string, string>; message?: string } | null;

export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) if (typeof value === "string" && !key.startsWith("$ACTION")) values[key] = value;
  return values;
}

export function parseForm<T>(schema: z.ZodType<T>, formData: FormData): { data: T; state?: never } | { data?: never; state: NonNullable<FormState> } {
  const values = formValues(formData);
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return { state: { errors, values, message: "Some answers need a fix before saving." } };
}
