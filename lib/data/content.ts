import "server-only";

import { unstable_cache } from "next/cache";

import { type Actor, authorize } from "@/lib/access/policy";
import type { ItemInput, QuoteInput } from "@/lib/content/inputs";
import { sectionDef } from "@/lib/content/sections";
import { PAGE_TEXT, PAGE_TEXT_KEYS, type PageText } from "@/lib/content/text";
import { recordAudit } from "@/lib/data/audit";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { openRoundNotice } from "@/lib/recruitment/rounds";
import type { ContentSection, OfficeKind } from "@/lib/generated/prisma/enums";

export const CONTENT_TAG = "content";

type Office = { id: number; name: string; kind: OfficeKind };
export type Item = { id: string; title: string; body: string; note: string; image: string | null; visible: boolean };
export type Quote = {
  id: string;
  quote: string;
  displayName: string;
  role: string;
  office: Office | null;
  consentGivenOn: string | null;
  consentVersion: string | null;
  visible: boolean;
};
export type Sections = Record<ContentSection, Item[]>;

export class ConsentMissing extends Error {}

const SECTION_NAMES: ContentSection[] = ["STAT", "ACTIVITY", "PATH_STEP", "EVENT", "FAQ", "UNIVERSITY"];
const ORDER = [{ sortOrder: "asc" as const }, { id: "asc" as const }];
const itemSelect = { id: true, section: true, title: true, body: true, note: true, image: true, visible: true };
const quoteSelect = {
  id: true,
  quote: true,
  displayName: true,
  role: true,
  office: { select: { id: true, name: true, kind: true } },
  consentGivenOn: true,
  consentVersion: true,
  visible: true,
};

function bySection(items: (Item & { section: ContentSection })[]): Sections {
  const sections = Object.fromEntries(SECTION_NAMES.map((s) => [s, [] as Item[]])) as Sections;
  for (const { section, ...item } of items) sections[section].push(item);
  return sections;
}

// Dates as strings: the result goes through the data cache, which stores JSON.
function toQuote(q: Omit<Quote, "consentGivenOn"> & { consentGivenOn: Date | null }): Quote {
  return { ...q, consentGivenOn: q.consentGivenOn?.toISOString().slice(0, 10) ?? null };
}

const defaultText = () => Object.fromEntries(PAGE_TEXT_KEYS.map((k) => [k, PAGE_TEXT[k].value])) as PageText;
const noSections = () => bySection([]);

type Saved = { key: string; value: string }[];

// Defaults are added after the cache, so a new default shows without anyone saving.
function withDefaults(saved: Saved): PageText {
  const text = defaultText();
  for (const { key, value } of saved) if (key in text) text[key as keyof PageText] = value;
  return text;
}

const readSavedText = (): Promise<Saved> => db().siteText.findMany({ select: { key: true, value: true } });

async function readPageText(): Promise<PageText> {
  return withDefaults(await readSavedText());
}

export type PublicContent = { sections: Sections; quotes: Quote[]; text: PageText };
// The cache stores JSON, so round dates are kept as strings.
type StoredContent = Omit<PublicContent, "text"> & { saved: Saved; rounds: { name: string; opensOn: string; closesOn: string }[] };

async function readStoredContent(): Promise<StoredContent> {
  const [items, quotes, saved, rounds] = await Promise.all([
    db().contentItem.findMany({ where: { visible: true }, select: itemSelect, orderBy: ORDER }),
    db().testimonial.findMany({
      where: { visible: true, consentGivenOn: { not: null }, consentVersion: { not: null } },
      select: quoteSelect,
      orderBy: ORDER,
    }),
    readSavedText(),
    db().recruitmentRound.findMany({ select: { name: true, opensOn: true, closesOn: true } }),
  ]);
  return {
    sections: bySection(items),
    quotes: quotes.map(toQuote),
    saved,
    rounds: rounds.map((r) => ({ name: r.name, opensOn: r.opensOn.toISOString(), closesOn: r.closesOn.toISOString() })),
  };
}

function toPublic({ saved, rounds, ...content }: StoredContent): PublicContent {
  const text = withDefaults(saved);
  const dated = rounds.map((r) => ({ name: r.name, opensOn: new Date(r.opensOn), closesOn: new Date(r.closesOn) }));
  text["apply.round"] ||= openRoundNotice(dated, new Date());
  return { ...content, text };
}

export async function readPublicContent(): Promise<PublicContent> {
  return toPublic(await readStoredContent());
}

const cachedContent = unstable_cache(readStoredContent, ["public-content-v3"], { tags: [CONTENT_TAG] });

// What the public pages read. Saving in the editor expires it. Without the database the pages still show their default text.
export async function getPublicContent(): Promise<PublicContent> {
  try {
    return toPublic(await cachedContent());
  } catch (error) {
    log.error("content.unavailable", { error });
    return { sections: noSections(), quotes: [], text: defaultText() };
  }
}

export async function getContentEditor(actor: Actor) {
  authorize(actor, { action: "content.edit" });
  const [items, quotes, text, offices, last] = await Promise.all([
    db().contentItem.findMany({ select: itemSelect, orderBy: ORDER }),
    db().testimonial.findMany({ select: quoteSelect, orderBy: ORDER }),
    readPageText(),
    db().office.findMany({ select: { id: true, name: true, kind: true }, orderBy: [{ kind: "desc" }, { name: "asc" }] }),
    db().auditEvent.findFirst({ where: { action: { startsWith: "content." } }, orderBy: { at: "desc" }, select: { at: true, actorPersonId: true } }),
  ]);
  const by = last?.actorPersonId
    ? await db().person.findUnique({ where: { id: last.actorPersonId }, select: { fullName: true } })
    : null;
  return {
    sections: bySection(items),
    quotes: quotes.map(toQuote),
    text,
    offices,
    lastChange: last ? { at: last.at, by: by?.fullName ?? null } : null,
  };
}

const afterLast = (max: { sortOrder: number | null }) => (max.sortOrder ?? 0) + 1;

export async function saveItem(actor: Actor, section: ContentSection, id: string | null, input: ItemInput): Promise<string> {
  authorize(actor, { action: "content.edit" });
  sectionDef(section);
  return db().$transaction(async (tx) => {
    const saved = id
      ? await tx.contentItem.update({ where: { id, section }, data: input, select: { id: true } })
      : await tx.contentItem.create({
          data: { ...input, section, sortOrder: afterLast((await tx.contentItem.aggregate({ where: { section }, _max: { sortOrder: true } }))._max) },
          select: { id: true },
        });
    await recordAudit(tx, {
      actorPersonId: actor.personId,
      action: id ? "content.update" : "content.create",
      targetType: "content_item",
      targetId: saved.id,
      meta: { section },
    });
    return saved.id;
  });
}

export async function saveQuote(actor: Actor, id: string | null, input: QuoteInput): Promise<string> {
  authorize(actor, { action: "content.edit" });
  return db().$transaction(async (tx) => {
    const saved = id
      ? await tx.testimonial.update({ where: { id }, data: input, select: { id: true } })
      : await tx.testimonial.create({
          data: { ...input, sortOrder: afterLast((await tx.testimonial.aggregate({ _max: { sortOrder: true } }))._max) },
          select: { id: true },
        });
    await recordAudit(tx, { actorPersonId: actor.personId, action: id ? "content.update" : "content.create", targetType: "testimonial", targetId: saved.id });
    return saved.id;
  });
}

export async function savePageText(actor: Actor, values: PageText): Promise<number> {
  authorize(actor, { action: "content.edit" });
  const current = await readPageText();
  const changed = PAGE_TEXT_KEYS.filter((key) => values[key] !== current[key]);
  await db().$transaction(async (tx) => {
    for (const key of changed) {
      await tx.siteText.upsert({ where: { key }, create: { key, value: values[key] }, update: { value: values[key] } });
      await recordAudit(tx, { actorPersonId: actor.personId, action: "content.update", targetType: "site_text", targetId: key });
    }
  });
  return changed.length;
}

export type ContentKind = "item" | "quote";

const target = (kind: ContentKind) => (kind === "item" ? "content_item" : "testimonial");

export async function deleteContent(actor: Actor, kind: ContentKind, id: string): Promise<void> {
  authorize(actor, { action: "content.edit" });
  await db().$transaction(async (tx) => {
    const { count } = kind === "item" ? await tx.contentItem.deleteMany({ where: { id } }) : await tx.testimonial.deleteMany({ where: { id } });
    if (count) await recordAudit(tx, { actorPersonId: actor.personId, action: "content.delete", targetType: target(kind), targetId: id });
  });
}

export async function setContentVisible(actor: Actor, kind: ContentKind, id: string, visible: boolean): Promise<void> {
  authorize(actor, { action: "content.edit" });
  await db().$transaction(async (tx) => {
    if (kind === "quote" && visible) {
      const quote = await tx.testimonial.findUnique({ where: { id }, select: { consentGivenOn: true, consentVersion: true } });
      if (!quote?.consentGivenOn || !quote.consentVersion) throw new ConsentMissing();
    }
    const { count } =
      kind === "item"
        ? await tx.contentItem.updateMany({ where: { id }, data: { visible } })
        : await tx.testimonial.updateMany({ where: { id }, data: { visible } });
    if (count) await recordAudit(tx, { actorPersonId: actor.personId, action: visible ? "content.show" : "content.hide", targetType: target(kind), targetId: id });
  });
}

// The list with one entry swapped with its neighbour; the same list when it can't move.
export function reorder<T extends { id: string }>(list: T[], id: string, direction: "up" | "down"): T[] {
  const from = list.findIndex((x) => x.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export async function moveContent(actor: Actor, kind: ContentKind, id: string, direction: "up" | "down"): Promise<void> {
  authorize(actor, { action: "content.edit" });
  await db().$transaction(async (tx) => {
    let siblings: { id: string }[];
    if (kind === "item") {
      const item = await tx.contentItem.findUnique({ where: { id }, select: { section: true } });
      if (!item) return;
      siblings = await tx.contentItem.findMany({ where: { section: item.section }, select: { id: true }, orderBy: ORDER });
    } else {
      siblings = await tx.testimonial.findMany({ select: { id: true }, orderBy: ORDER });
    }
    const ordered = reorder(siblings, id, direction);
    if (ordered === siblings) return;
    for (const [index, { id: siblingId }] of ordered.entries()) {
      const data = { sortOrder: index + 1 };
      if (kind === "item") await tx.contentItem.update({ where: { id: siblingId }, data });
      else await tx.testimonial.update({ where: { id: siblingId }, data });
    }
    await recordAudit(tx, { actorPersonId: actor.personId, action: "content.reorder", targetType: target(kind), targetId: id, meta: { direction } });
  });
}
