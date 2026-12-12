"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { issueLetter } from "@/lib/data/letters";

export async function issueLetterAction(): Promise<void> {
  const code = await issueLetter(await requireActor());
  redirect(`/app/letter/${code}`);
}
