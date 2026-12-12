"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { addGoal, deleteGoal, updateGoal } from "@/lib/data/growth";
import { addLearning, deleteLearning } from "@/lib/data/learning";
import { deleteReview, markDiscussed, saveReviewPart, startReview } from "@/lib/data/reviews";
import { savePlan } from "@/lib/data/talent";
import { beirutDay, termOf } from "@/lib/format";
import { goalSchema, learningSchema, planSchema, reviewPartSchema } from "@/lib/growth/inputs";
import { termDays } from "@/lib/growth/rules";
import { type FormState, parseForm } from "@/lib/forms";

const id = z.number().int().positive();
const uuid = z.uuid();
const kind = z.enum(["MID", "END"]);
const side = z.enum(["SELF", "LEADER"]);
const today = () => beirutDay(new Date()).toISOString().slice(0, 10);
const goalInput = () => {
  const { from, to } = termDays(termOf(new Date()));
  return goalSchema(from, to);
};

export async function addGoalAction(personId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(goalInput(), formData);
  if (parsed.state) return parsed.state;
  const result = await addGoal(await requireActor(), id.parse(personId), parsed.data);
  if (result.error) return { errors: {}, values: {}, message: result.error };
  refresh();
  return null;
}

export async function updateGoalAction(goalId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(goalInput(), formData);
  if (parsed.state) return parsed.state;
  await updateGoal(await requireActor(), uuid.parse(goalId), parsed.data);
  refresh();
  return null;
}

export async function deleteGoalAction(goalId: string): Promise<void> {
  await deleteGoal(await requireActor(), uuid.parse(goalId));
  refresh();
}

export async function addLearningAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(learningSchema(today()), formData);
  if (parsed.state) return parsed.state;
  await addLearning(await requireActor(), parsed.data);
  refresh();
  return null;
}

export async function deleteLearningAction(learningId: string): Promise<void> {
  await deleteLearning(await requireActor(), uuid.parse(learningId));
  refresh();
}

export async function savePlanAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(planSchema, formData);
  if (parsed.state) return parsed.state;
  await savePlan(await requireActor(), parsed.data);
  refresh();
  return null;
}

export async function startReviewAction(personId: number, officeId: number, reviewKind: string): Promise<void> {
  const result = await startReview(await requireActor(), id.parse(personId), id.parse(officeId), kind.parse(reviewKind));
  if (result.id) redirect(`/app/reviews/${result.id}`);
  refresh();
}

export async function savePartAction(reviewId: string, reviewSide: string, _: FormState, formData: FormData): Promise<FormState> {
  const which = side.parse(reviewSide);
  const parsed = parseForm(reviewPartSchema(which === "LEADER"), formData);
  if (parsed.state) return parsed.state;
  await saveReviewPart(await requireActor(), uuid.parse(reviewId), which, parsed.data);
  refresh();
  return null;
}

export async function discussedAction(reviewId: string): Promise<void> {
  await markDiscussed(await requireActor(), uuid.parse(reviewId));
  refresh();
}

export async function deleteReviewAction(reviewId: string): Promise<void> {
  await deleteReview(await requireActor(), uuid.parse(reviewId));
  redirect("/app/reviews");
}
