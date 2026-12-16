"use server";

import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { minutesFrom } from "@/lib/clickup/rules";
import { setTaskHours } from "@/lib/data/clickup";
import { type FormState, formValues } from "@/lib/forms";

const FIELD = /^h:([A-Za-z0-9_-]{1,64}):(\d{1,12})$/;

export async function setHoursAction(show: "missing" | "set", _: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const entries: { taskId: string; userId: number; minutes: number | null }[] = [];
  const errors: Record<string, string> = {};
  for (const [name, value] of formData) {
    const field = FIELD.exec(name);
    if (!field || typeof value !== "string") continue;
    const minutes = minutesFrom(value);
    if (minutes === "invalid") errors[name] = "Use 0.25 to 200 hours, in quarter hours.";
    else entries.push({ taskId: field[1], userId: Number(field[2]), minutes });
  }
  if (Object.keys(errors).length > 0) return { errors, values: formValues(formData), message: "Some hours need a fix before saving." };
  const saved = await setTaskHours(actor, entries);
  redirect(`/app/hours/tasks?${show === "set" ? "show=set&" : ""}saved=${saved}`);
}
