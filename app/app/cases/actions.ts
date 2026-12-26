"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { caseNoteSchema, closeCaseSchema, linkPersonSchema } from "@/lib/compliance/inputs";
import { addCaseNote, closeCase, deleteCase, linkPerson, moveCaseToMc, reopenCase, takeCase, unlinkPerson } from "@/lib/data/cases";
import { type FormState, parseForm } from "@/lib/forms";

const uuid = z.uuid();
const personId = z.number().int().positive();

export async function takeCaseAction(caseId: string): Promise<void> {
  await takeCase(await requireActor(), uuid.parse(caseId));
  refresh();
}

export async function addNoteAction(caseId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(caseNoteSchema, formData);
  if (parsed.state) return parsed.state;
  await addCaseNote(await requireActor(), uuid.parse(caseId), parsed.data.body);
  refresh();
  return null;
}

export async function moveCaseAction(caseId: string): Promise<void> {
  await moveCaseToMc(await requireActor(), uuid.parse(caseId));
  redirect("/app/cases?moved=1");
}

export async function closeCaseAction(caseId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(closeCaseSchema, formData);
  if (parsed.state) return parsed.state;
  await closeCase(await requireActor(), uuid.parse(caseId), parsed.data);
  refresh();
  return null;
}

export async function reopenCaseAction(caseId: string): Promise<void> {
  await reopenCase(await requireActor(), uuid.parse(caseId));
  refresh();
}

export async function linkPersonAction(caseId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(linkPersonSchema, formData);
  if (parsed.state) return parsed.state;
  await linkPerson(await requireActor(), uuid.parse(caseId), parsed.data.personId);
  refresh();
  return null;
}

export async function unlinkPersonAction(caseId: string, person: number): Promise<void> {
  await unlinkPerson(await requireActor(), uuid.parse(caseId), personId.parse(person));
  refresh();
}

export async function deleteCaseAction(caseId: string): Promise<void> {
  await deleteCase(await requireActor(), uuid.parse(caseId));
  redirect("/app/cases?tab=closed&deleted=1");
}
