"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { listUniversities, putOffDetails, saveMyDetails } from "@/lib/data/details";
import { type FormState, parseForm } from "@/lib/forms";
import { detailsSchema } from "@/lib/people/details";

export async function saveDetailsAction(_state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(detailsSchema(await listUniversities()), formData);
  // The error summary on the page names the fields, so no second message.
  if (parsed.state) return { ...parsed.state, message: undefined };
  await saveMyDetails(actor, parsed.data);
  redirect("/app/profile?done=saved");
}

export async function putOffDetailsAction() {
  await putOffDetails(await requireActor());
  redirect("/app");
}
