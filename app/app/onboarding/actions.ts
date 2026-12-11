"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { saveHandover } from "@/lib/data/handovers";
import { saveExitSurvey, setBuddy, setTaskDone } from "@/lib/data/onboarding";
import { addSetupTask, moveSetupTask, removeSetupTask, saveSetupTask } from "@/lib/data/onboarding-setup";
import { type FormState, parseForm } from "@/lib/forms";
import { handoverSchema, setupTaskSchema, surveySchema } from "@/lib/onboarding/inputs";

// Bound arguments reach the browser, so they are checked again here.
const uuid = z.uuid();
const id = z.number().int().positive();
const kind = z.enum(["ONBOARDING", "OFFBOARDING"]);
const direction = z.enum(["up", "down"]);

export async function tickAction(taskId: string, done: boolean): Promise<void> {
  await setTaskDone(await requireActor(), uuid.parse(taskId), z.boolean().parse(done));
  refresh();
}

export async function buddyAction(journeyId: string, formData: FormData): Promise<void> {
  const value = String(formData.get("buddyId") ?? "");
  await setBuddy(await requireActor(), uuid.parse(journeyId), value === "" ? null : id.parse(Number(value)));
  refresh();
}

export async function surveyAction(journeyId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(surveySchema, formData);
  // The scale has no field of its own to show its error.
  if (parsed.state) return { ...parsed.state, message: parsed.state.errors.recommend };
  await saveExitSurvey(await requireActor(), uuid.parse(journeyId), parsed.data);
  refresh();
  return null;
}

export async function addSetupTaskAction(officeId: number, journeyKind: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(setupTaskSchema, formData);
  if (parsed.state) return parsed.state;
  await addSetupTask(await requireActor(), id.parse(officeId), kind.parse(journeyKind), parsed.data);
  refresh();
  return null;
}

export async function saveSetupTaskAction(taskId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(setupTaskSchema, formData);
  if (parsed.state) return parsed.state;
  await saveSetupTask(await requireActor(), uuid.parse(taskId), parsed.data);
  refresh();
  return null;
}

export async function moveSetupTaskAction(taskId: string, to: string): Promise<void> {
  await moveSetupTask(await requireActor(), uuid.parse(taskId), direction.parse(to));
  refresh();
}

export async function removeSetupTaskAction(taskId: string): Promise<void> {
  await removeSetupTask(await requireActor(), uuid.parse(taskId));
  refresh();
}

export async function handoverAction(positionId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(handoverSchema, formData);
  if (parsed.state) return parsed.state;
  await saveHandover(await requireActor(), id.parse(positionId), parsed.data.body);
  refresh();
  return null;
}
