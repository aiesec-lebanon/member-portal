import "server-only";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { type DetailsInput, memberFieldsAfterSave, type University } from "@/lib/people/details";

// Members keep their details while they hold a position; afterwards they ask the DPO.
const canEdit = (actor: Actor) => actor.standing === "current";

export async function listUniversities(): Promise<University[]> {
  return db().contentItem.findMany({
    where: { section: "UNIVERSITY", visible: true },
    select: { id: true, title: true, note: true },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
}

export async function getDetailsEditor(actor: Actor) {
  if (!canEdit(actor)) throw new Forbidden();
  const [details, universities] = await Promise.all([db().personDetails.findUnique({ where: { personId: actor.personId } }), listUniversities()]);
  return { details, universities };
}

export async function saveMyDetails(actor: Actor, input: DetailsInput, now = new Date()) {
  if (!canEdit(actor)) throw new Forbidden();
  const personId = actor.personId;
  await db().$transaction(async (tx) => {
    const stored = await tx.personDetails.findUnique({ where: { personId } });
    const data = { ...input, memberFields: memberFieldsAfterSave(stored, stored?.memberFields ?? [], input), checkedAt: now };
    await tx.personDetails.upsert({ where: { personId }, create: { personId, ...data }, update: data });
    await recordAudit(tx, { actorPersonId: personId, action: "person.details_update", targetType: "person", targetId: String(personId) });
  });
}

// "Not now" on the Home card.
export async function putOffDetails(actor: Actor, now = new Date()) {
  if (!canEdit(actor)) throw new Forbidden();
  const personId = actor.personId;
  await db().personDetails.upsert({ where: { personId }, create: { personId, checkedAt: now }, update: { checkedAt: now } });
}

// What the Home card asks: to check what EXPA filled in, or to add details. Null once saved or put off.
export async function detailsPrompt(actor: Actor): Promise<"check" | "add" | null> {
  if (!canEdit(actor)) return null;
  const d = await db().personDetails.findUnique({ where: { personId: actor.personId } });
  if (d?.checkedAt) return null;
  const filled = d && [d.phone, d.email, d.birthday, d.universityId, d.universityOther, d.fieldOfStudy, d.graduationYear].some((v) => v !== null);
  return filled ? "check" : "add";
}
