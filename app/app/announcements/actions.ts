"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { createAnnouncement, deleteAnnouncement, updateAnnouncement } from "@/lib/data/announcements";
import { announcementSchema } from "@/lib/engagement/inputs";
import { beirutDay } from "@/lib/format";
import { type FormState, parseForm } from "@/lib/forms";

const uuid = z.uuid();
const today = () => beirutDay(new Date()).toISOString().slice(0, 10);

export async function createAnnouncementAction(officeId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(announcementSchema(today()), formData);
  if (parsed.state) return parsed.state;
  await createAnnouncement(await requireActor(), z.number().int().positive().parse(officeId), parsed.data);
  redirect("/app/announcements?done=posted");
}

export async function updateAnnouncementAction(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(announcementSchema(today()), formData);
  if (parsed.state) return parsed.state;
  await updateAnnouncement(await requireActor(), uuid.parse(id), parsed.data);
  redirect("/app/announcements?done=saved");
}

export async function deleteAnnouncementAction(id: string): Promise<void> {
  await deleteAnnouncement(await requireActor(), uuid.parse(id));
  redirect("/app/announcements?done=deleted");
}
