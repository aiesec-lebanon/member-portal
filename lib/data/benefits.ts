import "server-only";

import { type Actor, authorize, can, Forbidden, hasBenefits } from "@/lib/access/policy";
import type { OfferInput } from "@/lib/benefits/inputs";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";

// An offer runs to the end of its last day in Beirut.
export function beirutToday(now: Date): Date {
  return new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(now)}T00:00:00Z`);
}

const offerFields = {
  id: true,
  partner: true,
  title: true,
  details: true,
  code: true,
  howToRedeem: true,
  link: true,
  category: true,
  officeId: true,
  expiresOn: true,
  updatedAt: true,
  office: { select: { name: true, kind: true } },
  updatedBy: { select: { fullName: true } },
} as const;

export async function listOffers(actor: Actor, now = new Date()) {
  if (!hasBenefits(actor)) throw new Forbidden();
  const manage = can(actor, { action: "benefits.manage" });
  const today = beirutToday(now);
  const offices = [...new Set(actor.grants.map((g) => g.officeId))];
  const offers = await db().offer.findMany({
    where: manage
      ? undefined
      : { AND: [{ OR: [{ expiresOn: null }, { expiresOn: { gte: today } }] }, { OR: [{ officeId: null }, { officeId: { in: offices } }] }] },
    select: offerFields,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  const expired = (o: (typeof offers)[number]) => o.expiresOn !== null && o.expiresOn < today;
  return { manage, current: offers.filter((o) => !expired(o)), expired: offers.filter(expired) };
}

export type OfferView = Awaited<ReturnType<typeof listOffers>>["current"][number];

export async function getOfferEditor(actor: Actor, id: string | null) {
  authorize(actor, { action: "benefits.manage" });
  const [offer, offices] = await Promise.all([
    id ? db().offer.findUnique({ where: { id }, select: offerFields }) : null,
    db().office.findMany({ where: { kind: "LC" }, select: { id: true, name: true, kind: true }, orderBy: { name: "asc" } }),
  ]);
  return { offer, offices };
}

// Returns the offer's id, or null when it was deleted meanwhile.
export async function saveOffer(actor: Actor, id: string | null, input: OfferInput): Promise<string | null> {
  authorize(actor, { action: "benefits.manage" });
  const data = { ...input, updatedById: actor.personId };
  return db().$transaction(async (tx) => {
    if (id) {
      const { count } = await tx.offer.updateMany({ where: { id }, data });
      if (count === 0) return null;
    }
    const savedId = id ?? (await tx.offer.create({ data, select: { id: true } })).id;
    await recordAudit(tx, { actorPersonId: actor.personId, action: id ? "offer.update" : "offer.create", targetType: "offer", targetId: savedId });
    return savedId;
  });
}

export async function deleteOffer(actor: Actor, id: string): Promise<boolean> {
  authorize(actor, { action: "benefits.manage" });
  return db().$transaction(async (tx) => {
    const { count } = await tx.offer.deleteMany({ where: { id } });
    if (count === 1) await recordAudit(tx, { actorPersonId: actor.personId, action: "offer.delete", targetType: "offer", targetId: id });
    return count === 1;
  });
}
