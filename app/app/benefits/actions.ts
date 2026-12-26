"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { offerSchema } from "@/lib/benefits/inputs";
import { deleteOffer, saveOffer } from "@/lib/data/benefits";
import { type FormState, formValues, parseForm } from "@/lib/forms";

// Bound ids reach the browser, so they are checked again here.
const uuid = z.uuid();

export async function saveOfferAction(id: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const checkedId = id === null ? null : uuid.parse(id);
  const parsed = parseForm(offerSchema, formData);
  if (parsed.state) return parsed.state;
  if (!(await saveOffer(actor, checkedId, parsed.data))) {
    return { errors: {}, values: formValues(formData), message: "Someone deleted this offer while you were editing it. Go back to the offers to add it again." };
  }
  redirect("/app/benefits?done=saved");
}

export async function deleteOfferAction(id: string) {
  const actor = await requireActor();
  await deleteOffer(actor, uuid.parse(id));
  redirect("/app/benefits?done=deleted");
}
