"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { requestPrivacyAction } from "@/lib/data/privacy";

export async function requestErasureAction() {
  const actor = await requireActor();
  await requestPrivacyAction(actor, "ERASURE");
  redirect("/app/privacy");
}
