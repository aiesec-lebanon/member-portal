"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { concernSchema } from "@/lib/compliance/inputs";
import { CONCERNS_PER_DAY } from "@/lib/compliance/values";
import { allowConcern, concernDestinations, raiseConcern } from "@/lib/data/cases";
import { beirutDay } from "@/lib/format";
import { type FormState, formValues, parseForm } from "@/lib/forms";

export async function raiseConcernAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const offices = (await concernDestinations(actor)).map((o) => o.id);
  const parsed = parseForm(concernSchema(beirutDay(new Date()).toISOString().slice(0, 10), offices), formData);
  if (parsed.state) return parsed.state;
  if (!(await allowConcern(actor))) {
    return { errors: {}, values: formValues(formData), message: `You've sent ${CONCERNS_PER_DAY} concerns today. Try again tomorrow, or talk to your LCP or the MC directly.` };
  }
  await raiseConcern(actor, parsed.data);
  redirect(`/app/concerns?sent=${parsed.data.anonymous ? "anonymous" : "named"}`);
}
