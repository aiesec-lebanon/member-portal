import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import type { OfferInput } from "@/lib/benefits/inputs";
import { beirutToday, deleteOffer, getOfferEditor, listOffers, saveOffer } from "@/lib/data/benefits";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const [MC, LAU, AUB] = [182, 1001, 1002];
const member = (personId: number, officeId: number): Actor => ({ personId, standing: "current", grants: [{ tier: "MEMBER", officeId, function: "Marketing" }] });
const mcMember = member(5, MC);
const lauMember = member(6, LAU);
const aubMember = member(7, AUB);
const alumnus: Actor = { personId: 8, standing: "alumni", grants: [] };

// 23:30 on 11 December in Beirut (UTC+2).
const now = new Date("2026-12-11T21:30:00Z");
const offer = (input: Partial<OfferInput>): OfferInput => ({
  partner: "Café Younes",
  title: "15% off drinks",
  details: "",
  code: null,
  howToRedeem: "Show this page at the counter.",
  link: null,
  category: "FOOD",
  officeId: null,
  expiresOn: null,
  ...input,
});

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({
    data: [
      { id: MC, name: "AIESEC in Lebanon", kind: "MC" },
      { id: LAU, name: "LAU", kind: "LC", parentId: MC },
      { id: AUB, name: "AUB", kind: "LC", parentId: MC },
    ],
  });
  await t.prisma.person.createMany({ data: [5, 6, 7, 8].map((id) => ({ id, fullName: `Person ${id}` })) });
});

afterAll(async () => {
  await t.stop();
});

describe("beirutToday", () => {
  it("turns over at midnight in Beirut, not UTC", () => {
    expect(beirutToday(now).toISOString()).toBe("2026-12-11T00:00:00.000Z");
    expect(beirutToday(new Date("2026-12-11T22:30:00Z")).toISOString()).toBe("2026-12-12T00:00:00.000Z");
  });
});

describe("managing offers", () => {
  it("is for MC members only", async () => {
    await expect(saveOffer(lauMember, null, offer({}))).rejects.toBeInstanceOf(Forbidden);
    await expect(getOfferEditor(lauMember, null)).rejects.toBeInstanceOf(Forbidden);
  });

  it("records who added, changed and deleted each offer", async () => {
    const id = (await saveOffer(mcMember, null, offer({ partner: "Gym 961" })))!;
    expect(await saveOffer(mcMember, id, offer({ partner: "Gym 961", title: "Free first month" }))).toBe(id);
    const { offer: saved, offices } = await getOfferEditor(mcMember, id);
    expect(saved).toMatchObject({ title: "Free first month", updatedBy: { fullName: "Person 5" } });
    expect(offices.map((o) => o.name)).toEqual(["AUB", "LAU"]);

    expect(await deleteOffer(mcMember, id)).toBe(true);
    expect(await deleteOffer(mcMember, id)).toBe(false);
    expect(await saveOffer(mcMember, id, offer({}))).toBeNull();
    const events = await t.prisma.auditEvent.findMany({ where: { targetType: "offer", targetId: id }, orderBy: { at: "asc" } });
    expect(events.map((e) => [e.action, e.actorPersonId])).toEqual([
      ["offer.create", 5],
      ["offer.update", 5],
      ["offer.delete", 5],
    ]);
  });

  it("refuses a link that isn't https, even past the form", async () => {
    await expect(saveOffer(mcMember, null, offer({ link: "javascript:alert(1)" }))).rejects.toThrow();
  });
});

describe("listOffers", () => {
  beforeAll(async () => {
    await saveOffer(mcMember, null, offer({ title: "For everyone" }));
    await saveOffer(mcMember, null, offer({ title: "LAU only", officeId: LAU }));
    await saveOffer(mcMember, null, offer({ title: "AUB only", officeId: AUB }));
    await saveOffer(mcMember, null, offer({ title: "Last day today", expiresOn: new Date("2026-12-11") }));
    await saveOffer(mcMember, null, offer({ title: "Ended yesterday", expiresOn: new Date("2026-12-10") }));
  });

  const titles = (offers: { title: string }[]) => offers.map((o) => o.title).sort();

  it("shows members the live offers for everyone and for their committee", async () => {
    const lau = await listOffers(lauMember, now);
    expect(lau.manage).toBe(false);
    expect(titles(lau.current)).toEqual(["For everyone", "LAU only", "Last day today"]);
    expect(lau.expired).toEqual([]);
    expect(titles((await listOffers(aubMember, now)).current)).toEqual(["AUB only", "For everyone", "Last day today"]);
  });

  it("shows the MC every offer, with ended ones apart", async () => {
    const mc = await listOffers(mcMember, now);
    expect(mc.manage).toBe(true);
    expect(titles(mc.current)).toEqual(["AUB only", "For everyone", "LAU only", "Last day today"]);
    expect(titles(mc.expired)).toEqual(["Ended yesterday"]);
  });

  it("has nothing for alumni", async () => {
    await expect(listOffers(alumnus, now)).rejects.toBeInstanceOf(Forbidden);
  });
});
