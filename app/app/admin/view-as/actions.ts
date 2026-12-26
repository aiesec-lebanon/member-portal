"use server";

import { notFound, redirect } from "next/navigation";

import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { startViewAs } from "@/lib/auth/view-as";
import { type FormState, formValues } from "@/lib/forms";

export async function startViewAsAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "access.edit" })) notFound();
  const started = await startViewAs(actor.personId, {
    role: formData.get("role"),
    officeId: formData.get("officeId") || undefined,
    fn: formData.get("fn") || undefined,
  });
  if (!started) return { errors: {}, values: formValues(formData), message: "Choose a committee for LC roles, and a function for the other roles." };
  redirect("/app");
}
