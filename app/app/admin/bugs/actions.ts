"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { setBugStatus } from "@/lib/data/bugs";
import { BUG_STATUS, type BugStatus } from "@/lib/platform/bugs";

const input = z.object({ id: z.uuid(), status: z.enum(Object.keys(BUG_STATUS) as [BugStatus, ...BugStatus[]]) });

export async function setBugStatusAction(id: string, status: BugStatus, back: string) {
  const actor = await requireActor({ admin: true });
  const parsed = input.parse({ id, status });
  await setBugStatus(actor, parsed.id, parsed.status);
  redirect(back === "closed" ? "/app/admin/bugs?show=closed" : "/app/admin/bugs");
}
