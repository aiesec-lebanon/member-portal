import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { type Actor, Forbidden } from "@/lib/access/policy";
import { PAGE_TEXT } from "@/lib/content/text";
import {
  ConsentMissing,
  deleteContent,
  getContentEditor,
  moveContent,
  readPublicContent,
  reorder,
  saveItem,
  savePageText,
  saveQuote,
  setContentVisible,
} from "@/lib/data/content";
import type { PrismaClient } from "@/lib/generated/prisma/client";

import { testDatabase } from "../db";

const holder = vi.hoisted(() => ({ prisma: undefined as unknown as PrismaClient }));
vi.mock("@/lib/db", async (actual) => ({ ...(await actual<object>()), db: () => holder.prisma }));

let t: Awaited<ReturnType<typeof testDatabase>>;
const admin: Actor = { personId: 7, standing: "current", grants: [{ tier: "PLATFORM_ADMIN", officeId: 182, function: null }] };
const mcvp: Actor = { personId: 8, standing: "current", grants: [{ tier: "MCVP", officeId: 182, function: "Talent Management" }] };
const quote = { quote: "I grew here.", displayName: "Rana A.", role: "Team leader", officeId: 1001, consentGivenOn: null, consentVersion: null, visible: false };
const consent = { consentGivenOn: new Date("2026-12-01T00:00:00Z"), consentVersion: "2026-12" };

beforeAll(async () => {
  t = await testDatabase();
  holder.prisma = t.prisma;
  await t.prisma.office.createMany({ data: [{ id: 182, name: "AIESEC in Lebanon", kind: "MC" }, { id: 1001, name: "LAU", kind: "LC", parentId: 182 }] });
  await t.prisma.person.create({ data: { id: 7, fullName: "Nour Haddad" } });
});

afterAll(async () => {
  await t.stop();
});

describe("public content", () => {
  it("serves visible items in order, the default page text, and no quotes yet", async () => {
    const content = await readPublicContent();
    expect(content.sections.UNIVERSITY.map((u) => u.note)).toEqual(["LAU", "AUB"]);
    expect(content.sections.EVENT[0]).toMatchObject({ title: "National conferences", note: "Every four months", image: "conference" });
    expect(content.quotes).toEqual([]);
    expect(content.text["home.heroTitle"]).toBe(PAGE_TEXT["home.heroTitle"].value);
  });

  it("leaves out hidden items and quotes without consent", async () => {
    const id = await saveItem(admin, "FAQ", null, { title: "Draft question?", body: "Not yet.", note: "", image: null, visible: false });
    await saveQuote(admin, null, quote);
    const content = await readPublicContent();
    expect(content.sections.FAQ.map((f) => f.id)).not.toContain(id);
    expect(content.quotes).toEqual([]);
  });
});

describe("content editor", () => {
  it("is for the platform admin only", async () => {
    await expect(getContentEditor(mcvp)).rejects.toBeInstanceOf(Forbidden);
    await expect(saveItem(mcvp, "FAQ", null, { title: "Q", body: "A", note: "", image: null, visible: true })).rejects.toBeInstanceOf(Forbidden);
    await expect(savePageText(mcvp, {} as never)).rejects.toBeInstanceOf(Forbidden);
  });

  it("adds new items at the end, edits them in place and says who changed the site last", async () => {
    const id = await saveItem(admin, "STAT", null, { title: "1948", body: "The year AIESEC began", note: "", image: null, visible: true });
    await saveItem(admin, "STAT", id, { title: "1948", body: "The year AIESEC was founded", note: "", image: null, visible: true });
    const editor = await getContentEditor(admin);
    expect(editor.sections.STAT.at(-1)).toMatchObject({ id, body: "The year AIESEC was founded" });
    expect(editor.lastChange?.by).toBe("Nour Haddad");
  });

  it("won't move an item into another section by editing it", async () => {
    const editor = await getContentEditor(admin);
    const faq = editor.sections.FAQ[0].id;
    await expect(saveItem(admin, "STAT", faq, { title: "1", body: "x", note: "", image: null, visible: true })).rejects.toThrow();
  });

  it("audits changes with ids and codes only", async () => {
    const events = await t.prisma.auditEvent.findMany({ where: { action: { startsWith: "content." } } });
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) expect(JSON.stringify(e)).not.toMatch(/AIESEC|grew|Rana/);
  });

  it("shows a quote only once consent is on file", async () => {
    const id = await saveQuote(admin, null, quote);
    await expect(setContentVisible(admin, "quote", id, true)).rejects.toBeInstanceOf(ConsentMissing);
    await saveQuote(admin, id, { ...quote, ...consent });
    await setContentVisible(admin, "quote", id, true);
    const shown = (await readPublicContent()).quotes;
    expect(shown).toEqual([expect.objectContaining({ id, displayName: "Rana A.", consentGivenOn: "2026-12-01", office: { id: 1001, name: "LAU", kind: "LC" } })]);

    await saveQuote(admin, id, quote);
    expect((await readPublicContent()).quotes).toEqual([]);
  });

  it("moves items within their section and stops at the ends", async () => {
    const before = (await getContentEditor(admin)).sections.PATH_STEP.map((s) => s.title);
    const second = (await getContentEditor(admin)).sections.PATH_STEP[1].id;
    await moveContent(admin, "item", second, "up");
    await moveContent(admin, "item", second, "up");
    const after = (await getContentEditor(admin)).sections.PATH_STEP.map((s) => s.title);
    expect(after).toEqual([before[1], before[0], ...before.slice(2)]);
    expect((await getContentEditor(admin)).sections.STAT[0].title).toBe("2");
  });

  it("hides, shows and deletes", async () => {
    const id = (await getContentEditor(admin)).sections.UNIVERSITY[1].id;
    await setContentVisible(admin, "item", id, false);
    expect((await readPublicContent()).sections.UNIVERSITY.map((u) => u.note)).toEqual(["LAU"]);
    await deleteContent(admin, "item", id);
    expect((await getContentEditor(admin)).sections.UNIVERSITY.map((u) => u.note)).toEqual(["LAU"]);
  });

  it("saves only the page text that changed", async () => {
    const { text } = await getContentEditor(admin);
    expect(await savePageText(admin, { ...text, "apply.round": "Spring round is open." })).toBe(1);
    expect(await savePageText(admin, { ...text, "apply.round": "Spring round is open." })).toBe(0);
    expect((await readPublicContent()).text["apply.round"]).toBe("Spring round is open.");
    expect(await t.prisma.siteText.count()).toBe(1);
  });
});

describe("reorder", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("swaps with the neighbour and leaves the ends alone", () => {
    expect(reorder(list, "b", "up").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(reorder(list, "b", "down").map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(reorder(list, "a", "up")).toBe(list);
    expect(reorder(list, "c", "down")).toBe(list);
    expect(reorder(list, "zz", "down")).toBe(list);
  });
});
