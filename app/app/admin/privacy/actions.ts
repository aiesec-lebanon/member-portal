"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { closePrivacyRequest } from "@/lib/data/privacy";

const input = z.object({ id: z.uuid(), outcome: z.enum(["DONE", "REJECTED"]) });

export async function closeRequestAction(id: string, outcome: "DONE" | "REJECTED") {
  const actor = await requireActor({ admin: true });
  const parsed = input.parse({ id, outcome });
  await closePrivacyRequest(actor, parsed.id, parsed.outcome);
  redirect("/app/admin/privacy");
}
