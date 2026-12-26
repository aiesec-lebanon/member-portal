"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { logCheckIn } from "@/lib/data/checkins";
import { answerPulse, closePulse, openPulse } from "@/lib/data/pulse";
import { checkInSchema, pulseAnswerSchema, pulseSchema } from "@/lib/engagement/inputs";
import { type FormState, parseForm } from "@/lib/forms";

const id = z.number().int().positive();
const uuid = z.uuid();

export async function logCheckInAction(personId: number, officeId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(checkInSchema, formData);
  if (parsed.state) return parsed.state;
  await logCheckIn(await requireActor(), id.parse(personId), id.parse(officeId), parsed.data.note);
  refresh();
  return null;
}

export async function openPulseAction(officeId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(pulseSchema, formData);
  if (parsed.state) return parsed.state;
  const result = await openPulse(await requireActor(), id.parse(officeId), parsed.data.days);
  if (result.error) return { errors: {}, values: {}, message: result.error };
  refresh();
  return null;
}

export async function closePulseAction(pulseId: string): Promise<void> {
  await closePulse(await requireActor(), uuid.parse(pulseId));
  refresh();
}

export async function answerPulseAction(pulseId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(pulseAnswerSchema, formData);
  if (parsed.state) return parsed.state;
  await answerPulse(await requireActor(), uuid.parse(pulseId), parsed.data);
  refresh();
  return null;
}
