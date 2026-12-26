import { z } from "zod";

export const EMPTY = "This can't be empty.";
export const tooLong = (max: number) => `Keep it to ${max} characters or fewer.`;

export const requiredText = (max: number) => z.string().trim().min(1, EMPTY).max(max, tooLong(max));
// A blank or missing answer is null.
export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v), schema.nullable());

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
