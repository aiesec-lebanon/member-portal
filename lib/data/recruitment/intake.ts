import "server-only";

import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { officeLabel } from "@/lib/format";
import type { ReceivedApplication } from "@/lib/recruitment/form";
import { roundFor } from "@/lib/recruitment/rounds";

import { ensureSetup, type Tx } from "./setup";

const words = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

// The university's short name in the site editor names its LC: LAU goes to AIESEC in LAU.
export async function officeForUniversity(tx: Tx, university: string | null): Promise<number | null> {
  if (!university) return null;
  const universities = await tx.contentItem.findMany({ where: { section: "UNIVERSITY" }, select: { title: true, note: true } });
  const match = universities.find((u) => words(u.title) === words(university));
  const names = match ? [match.note, match.title] : [university];
  const offices = await tx.office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true } });
  for (const name of names.filter(Boolean)) {
    const office = offices.find((o) => words(officeLabel(o)) === words(`AIESEC in ${name}`));
    if (office) return office.id;
  }
  return null;
}

const isDuplicate = (error: unknown) => (error as { code?: string })?.code === "P2002";

// AIESEC Forms retries a delivery it isn't sure about, so a response it already sent is not stored twice.
export async function receiveApplication(input: ReceivedApplication): Promise<"created" | "duplicate"> {
  try {
    return await db().$transaction(async (tx) => {
      if (await tx.application.findUnique({ where: { responseId: input.responseId }, select: { id: true } })) return "duplicate";
      const round = roundFor(await tx.recruitmentRound.findMany(), input.submittedAt);
      const officeId = await officeForUniversity(tx, input.university);
      const stepId = officeId === null ? null : (await ensureSetup(tx, officeId)).appliedId;
      const { otherAnswers, ...fields } = input;
      const application = await tx.application.create({
        data: { ...fields, otherAnswers, roundId: round?.id ?? null, officeId, stepId },
        select: { id: true },
      });
      if (stepId) await tx.applicationMove.create({ data: { applicationId: application.id, stepId, at: input.submittedAt } });
      await recordAudit(tx, { actorPersonId: null, action: "recruitment.receive", targetType: "application", targetId: application.id });
      return "created";
    });
  } catch (error) {
    if (isDuplicate(error)) return "duplicate";
    throw error;
  }
}

export async function recordFormsTest(): Promise<void> {
  await recordAudit(db(), { actorPersonId: null, action: "forms.test" });
}
