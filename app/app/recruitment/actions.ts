"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { CONTENT_TAG } from "@/lib/data/content";
import { addKept, decide, deleteApplication, setTaskLink, schedule, transfer, moveToStep } from "@/lib/data/recruitment/applicant";
import { saveScorecard } from "@/lib/data/recruitment/interviews";
import { clearCvs, deleteRound, saveRound } from "@/lib/data/recruitment/rounds";
import {
  addCriterion,
  addStep,
  moveCriterion,
  moveStep,
  removeCriterion,
  removeStep,
  renameCriterion,
  renameStep,
  saveEmail,
  saveTask,
} from "@/lib/data/recruitment/setup";
import { type FormState, parseForm } from "@/lib/forms";
import { emailSchema, nameSchema, roundSchema, scheduleSchema, scorecardSchema, taskLinkSchema, taskSchema } from "@/lib/recruitment/inputs";

// Bound arguments reach the browser, so they are checked again here.
const uuid = z.uuid();
const officeId = z.number().int().positive();
const direction = z.enum(["up", "down"]);
const outcome = z.enum(["JOINED", "NOT_SELECTED", "WITHDREW"]).nullable();
const emailKind = z.enum(["TASK", "INVITE", "JOINED", "NOT_SELECTED", "KEPT"]);

function done(): FormState {
  refresh();
  return null;
}

function refused(message: string): FormState {
  return { errors: {}, values: {}, message };
}

export async function moveAction(id: string, stepId: string): Promise<void> {
  await moveToStep(await requireActor(), uuid.parse(id), uuid.parse(stepId));
  refresh();
}

export async function decideAction(id: string, value: string | null): Promise<void> {
  await decide(await requireActor(), uuid.parse(id), outcome.parse(value));
  refresh();
}

export async function transferAction(id: string, formData: FormData): Promise<void> {
  await transfer(await requireActor(), uuid.parse(id), officeId.parse(Number(formData.get("officeId"))));
  refresh();
}

export async function deleteApplicationAction(id: string, back: string): Promise<void> {
  await deleteApplication(await requireActor(), uuid.parse(id));
  const page = z.string().max(300).safeParse(back);
  redirect(page.success && page.data.startsWith("/app/recruitment?") ? page.data : "/app/recruitment");
}

export async function addKeptAction(id: string, roundId: string): Promise<void> {
  await addKept(await requireActor(), uuid.parse(id), uuid.parse(roundId));
  refresh();
}

export async function scheduleAction(id: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(scheduleSchema, formData);
  if (parsed.state) return parsed.state;
  const interviewerIds = formData.getAll("interviewer").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  await schedule(actor, uuid.parse(id), { interviewAt: parsed.data.interviewAt, interviewerIds });
  return done();
}

export async function taskLinkAction(id: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(taskLinkSchema, formData);
  if (parsed.state) return parsed.state;
  await setTaskLink(actor, uuid.parse(id), parsed.data.taskLink);
  return done();
}

export async function scorecardAction(interviewId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(scorecardSchema, formData);
  if (parsed.state) return parsed.state;
  const scores: Record<string, number> = {};
  for (const [key, value] of formData) {
    if (key.startsWith("score_") && typeof value === "string") scores[key.slice(6)] = Number(value);
  }
  await saveScorecard(actor, uuid.parse(interviewId), { scores, note: parsed.data.note });
  return done();
}

export async function addStepAction(office: number, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(nameSchema(40), formData);
  if (parsed.state) return parsed.state;
  await addStep(actor, officeId.parse(office), parsed.data.name);
  return done();
}

export async function renameStepAction(stepId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(nameSchema(40), formData);
  if (parsed.state) return parsed.state;
  await renameStep(actor, uuid.parse(stepId), parsed.data.name);
  return done();
}

export async function removeStepAction(stepId: string): Promise<FormState> {
  const removed = await removeStep(await requireActor(), uuid.parse(stepId));
  return removed ? done() : refused("Move everyone out of this step before removing it.");
}

export async function moveStepAction(stepId: string, to: "up" | "down"): Promise<void> {
  await moveStep(await requireActor(), uuid.parse(stepId), direction.parse(to));
  refresh();
}

export async function saveTaskAction(office: number, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(taskSchema, formData);
  if (parsed.state) return parsed.state;
  const saved = await saveTask(actor, officeId.parse(office), parsed.data);
  return saved ? done() : refused("Move everyone out of the task step before switching it off.");
}

export async function addCriterionAction(office: number, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(nameSchema(80), formData);
  if (parsed.state) return parsed.state;
  await addCriterion(actor, officeId.parse(office), parsed.data.name);
  return done();
}

export async function renameCriterionAction(criterionId: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(nameSchema(80), formData);
  if (parsed.state) return parsed.state;
  await renameCriterion(actor, uuid.parse(criterionId), parsed.data.name);
  return done();
}

export async function removeCriterionAction(criterionId: string): Promise<void> {
  await removeCriterion(await requireActor(), uuid.parse(criterionId));
  refresh();
}

export async function moveCriterionAction(criterionId: string, to: "up" | "down"): Promise<void> {
  await moveCriterion(await requireActor(), uuid.parse(criterionId), direction.parse(to));
  refresh();
}

export async function saveEmailAction(office: number, kind: string, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(emailSchema, formData);
  if (parsed.state) return parsed.state;
  await saveEmail(actor, officeId.parse(office), emailKind.parse(kind), parsed.data);
  return done();
}

// The apply page shows the open round, so it is refreshed too.
export async function saveRoundAction(id: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(roundSchema, formData);
  if (parsed.state) return parsed.state;
  await saveRound(actor, id === null ? null : uuid.parse(id), parsed.data);
  updateTag(CONTENT_TAG);
  return done();
}

export async function deleteRoundAction(id: string): Promise<FormState> {
  const deleted = await deleteRound(await requireActor(), uuid.parse(id));
  if (!deleted) return refused("This round has applications, so it stays until they are deleted.");
  updateTag(CONTENT_TAG);
  return done();
}

export async function clearCvsAction(ids: string[]): Promise<void> {
  await clearCvs(await requireActor(), z.array(uuid).max(5000).parse(ids));
  refresh();
}
