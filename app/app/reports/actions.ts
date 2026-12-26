"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { saveTargets } from "@/lib/data/reports";
import { type FormState, formValues } from "@/lib/forms";
import { termOf } from "@/lib/format";

const id = z.number().int().positive();
const term = z.string().regex(/^\d{2}\.\d{2}$/);

export async function saveTargetsAction(officeId: number, forTerm: string, _: FormState, formData: FormData): Promise<FormState> {
  const [office, t] = [id.parse(officeId), term.parse(forTerm)];
  const values = formValues(formData);
  const result = await saveTargets(await requireActor(), office, t, values);
  if (result.error) return { errors: {}, values, message: result.error };
  if (result.fields) return { errors: result.fields, values, message: "Some targets need a fix before saving." };
  redirect(t === termOf(new Date()) ? `/app/reports?lc=${office}&term=${t}` : `/app/reports/targets?lc=${office}&term=${t}&saved=1`);
}
