"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { addAway, deleteAway } from "@/lib/data/away";
import { makeCalendarLink, removeCalendarLink } from "@/lib/data/calendar";
import { decideHours, deleteHours, logHours } from "@/lib/data/hours";
import { addInvite, cancelMeeting, createMeeting, markAttendance, removeInvite, updateMeeting } from "@/lib/data/meetings";
import { type FormState, parseForm } from "@/lib/forms";
import { awaySchema, declineSchema, hoursSchema, meetingSchema } from "@/lib/meetings/inputs";

// Bound arguments reach the browser, so they are checked again here.
const uuid = z.uuid();
const id = z.number().int().positive();
const mark = z.enum(["PRESENT", "LATE", "EXCUSED", "ABSENT"]);
const scope = z.enum(["ONE", "LATER"]);

export async function createMeetingAction(officeId: number, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(meetingSchema, formData);
  if (parsed.state) return parsed.state;
  const meetingId = await createMeeting(await requireActor(), id.parse(officeId), parsed.data);
  redirect(`/app/meetings/${meetingId}`);
}

export async function updateMeetingAction(meetingId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(meetingSchema, formData);
  if (parsed.state) return parsed.state;
  await updateMeeting(await requireActor(), uuid.parse(meetingId), parsed.data);
  redirect(`/app/meetings/${meetingId}`);
}

export async function cancelMeetingAction(meetingId: string, which: "ONE" | "LATER"): Promise<void> {
  await cancelMeeting(await requireActor(), uuid.parse(meetingId), scope.parse(which));
  redirect(`/app/meetings/${meetingId}`);
}

// Each person's choice arrives as mark_<id>; an empty value clears it.
export async function markAction(meetingId: string, formData: FormData): Promise<void> {
  const marks = new Map<number, z.infer<typeof mark> | null>();
  for (const [key, value] of formData) {
    const match = /^mark_(\d+)$/.exec(key);
    if (!match) continue;
    marks.set(id.parse(Number(match[1])), value === "" ? null : mark.parse(value));
  }
  await markAttendance(await requireActor(), uuid.parse(meetingId), marks);
  redirect(`/app/meetings/${meetingId}?saved=1`);
}

export async function addInviteAction(meetingId: string, formData: FormData): Promise<void> {
  await addInvite(await requireActor(), uuid.parse(meetingId), id.parse(Number(formData.get("personId"))));
  refresh();
}

export async function removeInviteAction(meetingId: string, personId: number): Promise<void> {
  await removeInvite(await requireActor(), uuid.parse(meetingId), id.parse(personId));
  refresh();
}

export async function logHoursAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(hoursSchema, formData);
  if (parsed.state) return parsed.state;
  await logHours(await requireActor(), parsed.data);
  refresh();
  return null;
}

export async function deleteHoursAction(logId: string): Promise<void> {
  await deleteHours(await requireActor(), uuid.parse(logId));
  refresh();
}

export async function confirmHoursAction(logId: string): Promise<void> {
  await decideHours(await requireActor(), uuid.parse(logId), true, null);
  refresh();
}

export async function declineHoursAction(logId: string, formData: FormData): Promise<void> {
  const { note } = declineSchema.parse({ note: formData.get("note") ?? "" });
  await decideHours(await requireActor(), uuid.parse(logId), false, note);
  refresh();
}

export async function addAwayAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(awaySchema, formData);
  if (parsed.state) return parsed.state;
  await addAway(await requireActor(), parsed.data);
  refresh();
  return null;
}

export async function makeCalendarLinkAction(): Promise<void> {
  await makeCalendarLink(await requireActor());
  refresh();
}

export async function removeCalendarLinkAction(): Promise<void> {
  await removeCalendarLink(await requireActor());
  refresh();
}

export async function deleteAwayAction(awayId: string): Promise<void> {
  await deleteAway(await requireActor(), uuid.parse(awayId));
  refresh();
}
