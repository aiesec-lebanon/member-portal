"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { policySchema } from "@/lib/compliance/inputs";
import { acceptPolicy, savePolicy, setPolicyRetired } from "@/lib/data/policies";
import { type FormState, parseForm } from "@/lib/forms";

const uuid = z.uuid();

export async function acceptPolicyAction(policyId: string): Promise<void> {
  await acceptPolicy(await requireActor(), uuid.parse(policyId));
  refresh();
}

export async function savePolicyAction(policyId: string | null, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(policySchema, formData);
  if (parsed.state) return parsed.state;
  const id = await savePolicy(await requireActor(), policyId === null ? null : uuid.parse(policyId), parsed.data);
  redirect(`/app/policies?saved=${id}`);
}

export async function retirePolicyAction(policyId: string, retired: boolean): Promise<void> {
  await setPolicyRetired(await requireActor(), uuid.parse(policyId), z.boolean().parse(retired));
  redirect("/app/policies");
}
