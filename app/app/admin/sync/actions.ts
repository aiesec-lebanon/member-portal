"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { syncNow } from "@/lib/data/sync";

export async function syncNowAction() {
  const actor = await requireActor({ admin: true });
  const outcome = await syncNow(actor);
  redirect(`/app/admin/sync?result=${"blocked" in outcome ? outcome.blocked : outcome.ok ? "ok" : "failed"}`);
}
