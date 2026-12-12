"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { allowBugReport, reportBug } from "@/lib/data/bugs";
import { type FormState, formValues, parseForm } from "@/lib/forms";
import { browserFrom, BUGS_PER_DAY, bugSchema, IMAGE_MAX_BYTES } from "@/lib/platform/bugs";
import { prepareImage } from "@/lib/platform/images";

const IMAGE_ERRORS = {
  too_big: `Pick an image under ${IMAGE_MAX_BYTES / 1024 / 1024} MB.`,
  unreadable: "This file isn't an image we can open. Try a PNG or JPEG screenshot.",
};

export async function reportBugAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor();
  const parsed = parseForm(bugSchema, formData);
  if (parsed.state) return parsed.state;
  const file = formData.get("image");
  const image = file instanceof File && file.size > 0 ? await prepareImage(file) : null;
  if (typeof image === "string") return { errors: { image: IMAGE_ERRORS[image] }, values: formValues(formData), message: "Some answers need a fix before saving." };
  if (!(await allowBugReport(actor))) {
    return { errors: {}, values: formValues(formData), message: `You've sent ${BUGS_PER_DAY} reports today. Try again tomorrow.` };
  }
  await reportBug(actor, { ...parsed.data, browser: browserFrom((await headers()).get("user-agent")) }, image);
  redirect("/app/bugs?sent=1");
}
