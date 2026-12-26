"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { deleteRecognition, giveRecognition } from "@/lib/data/recognition";
import { recognitionSchema } from "@/lib/engagement/inputs";
import { type FormState, parseForm } from "@/lib/forms";

export async function recogniseAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(recognitionSchema, formData);
  if (parsed.state) return parsed.state;
  await giveRecognition(await requireActor(), parsed.data);
  redirect("/app/recognition?sent=1");
}

export async function deleteRecognitionAction(id: string): Promise<void> {
  await deleteRecognition(await requireActor(), z.uuid().parse(id));
  refresh();
}
