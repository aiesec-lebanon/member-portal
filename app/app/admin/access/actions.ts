"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { saveAccessMatrix } from "@/lib/data/access";

export async function saveAccessAction(formData: FormData): Promise<void> {
  const actor = await requireActor({ admin: true });
  const rows = formData
    .getAll("right")
    .filter((v): v is string => typeof v === "string")
    .map((v) => {
      const [role, right] = v.split(":");
      return { role, right };
    });
  await saveAccessMatrix(actor, rows);
  redirect("/app/admin/access?saved=1");
}
