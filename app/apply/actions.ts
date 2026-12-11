"use server";

import { headers } from "next/headers";

import { applicationSchema, sendApplication } from "@/lib/apply";
import { allowApplication } from "@/lib/data/applications";
import { getPublicContent } from "@/lib/data/content";
import { formValues } from "@/lib/forms";
import { dateAndTime, firstName } from "@/lib/format";
import { clientIp } from "@/lib/security/client-ip";

export type Sent = { firstName: string; university: string; committee: string; keep: boolean; at: string };
export type ApplyState = { errors: Record<string, string>; values: Record<string, string>; message?: string; sent?: never } | { sent: Sent } | null;

export async function submitApplication(_state: ApplyState, formData: FormData): Promise<ApplyState> {
  const { sections, text } = await getPublicContent();
  const universities = sections.UNIVERSITY;
  const values = formValues(formData);
  const parsed = applicationSchema(universities.map((u) => u.title)).safeParse(values);

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, values };
  }

  const { website, ...application } = parsed.data;
  const university = universities.find((u) => u.title === application.university)!;
  const sent: Sent = {
    firstName: firstName(application.name),
    university: university.title,
    committee: `AIESEC in ${university.note || university.title}`,
    keep: application.keepForNextRound,
    at: dateAndTime(new Date()),
  };
  // Bots that fill the hidden field are thanked and ignored.
  if (website) return { sent };

  const tryLater = `Try again in a few minutes. If it keeps happening, write to ${text["site.contactEmail"]}.`;
  if (!(await allowApplication(clientIp(await headers())))) {
    return { errors: {}, values, message: `Too many applications came from your network in the last few minutes. ${tryLater}` };
  }
  if (!(await sendApplication(application))) {
    return { errors: {}, values, message: `It did not reach us. Your answers are still here. ${tryLater}` };
  }
  return { sent };
}
