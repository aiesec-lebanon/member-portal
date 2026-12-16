"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { addAttendees, cancelEvent, changeAttendees, createEvent, updateEvent } from "@/lib/data/events";
import { eventSchema, partSchema } from "@/lib/events/inputs";
import { type FormState, parseForm } from "@/lib/forms";

// Bound arguments reach the browser, so they are checked again here.
const uuid = z.uuid();
const id = z.number().int().positive();

export async function createEventAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(eventSchema, formData);
  if (parsed.state) return parsed.state;
  const eventId = await createEvent(await requireActor(), parsed.data);
  redirect(`/app/events/${eventId}`);
}

export async function updateEventAction(eventId: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(eventSchema, formData);
  if (parsed.state) return parsed.state;
  await updateEvent(await requireActor(), uuid.parse(eventId), parsed.data);
  redirect(`/app/events/${eventId}`);
}

export async function cancelEventAction(eventId: string): Promise<void> {
  await cancelEvent(await requireActor(), uuid.parse(eventId));
  redirect(`/app/events/${eventId}`);
}

export async function addAttendeesAction(eventId: string, formData: FormData): Promise<void> {
  const people = formData.getAll("person").map((p) => id.parse(Number(p)));
  if (people.length === 0) redirect(`/app/events/${uuid.parse(eventId)}?add=none#took-part`);
  const added = await addAttendees(await requireActor(), uuid.parse(eventId), people, partSchema.parse(formData.get("part")));
  redirect(`/app/events/${eventId}?added=${added}#took-part`);
}

// Each person's part arrives as part_<id>.
export async function saveAttendeesAction(eventId: string, formData: FormData): Promise<void> {
  const changes = new Map<number, z.infer<typeof partSchema>>();
  for (const [key, value] of formData) {
    const match = /^part_(\d+)$/.exec(key);
    if (match) changes.set(id.parse(Number(match[1])), partSchema.parse(value));
  }
  await changeAttendees(await requireActor(), uuid.parse(eventId), changes);
  redirect(`/app/events/${eventId}?saved=1#took-part`);
}

export async function removeAttendeeAction(eventId: string, personId: number): Promise<void> {
  await changeAttendees(await requireActor(), uuid.parse(eventId), new Map([[id.parse(personId), null]]));
  redirect(`/app/events/${eventId}?removed=1#took-part`);
}
