"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { itemSchema, pageTextSchema, quoteSchema } from "@/lib/content/inputs";
import { sectionByTab } from "@/lib/content/sections";
import { requireActor } from "@/lib/auth/server";
import {
  CONTENT_TAG,
  type ContentKind,
  deleteContent,
  moveContent,
  saveItem,
  savePageText,
  saveQuote,
  setContentVisible,
} from "@/lib/data/content";
import { type FormState, parseForm } from "@/lib/forms";

// Bound arguments reach the browser, so they are checked again here.
const uuid = z.uuid();
const checkedId = (id: string | null) => (id === null ? null : uuid.parse(id));

function section(tab: string) {
  const def = sectionByTab(tab);
  if (!def) throw new Error("Unknown content section");
  return def;
}

const editorUrl = (tab: string, id?: string) => `/app/admin/content?${new URLSearchParams({ tab, ...(id && { edit: id }) })}`;

export async function saveItemAction(tab: string, id: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const def = section(tab);
  const parsed = parseForm(itemSchema(def), formData);
  if (parsed.state) return parsed.state;
  const saved = await saveItem(actor, def.section, checkedId(id), parsed.data);
  updateTag(CONTENT_TAG);
  redirect(`${editorUrl(tab, saved)}&saved=1`);
}

export async function saveQuoteAction(id: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const parsed = parseForm(quoteSchema, formData);
  if (parsed.state) return parsed.state;
  const saved = await saveQuote(actor, checkedId(id), parsed.data);
  updateTag(CONTENT_TAG);
  redirect(`${editorUrl("quotes", saved)}&saved=1`);
}

export async function savePageTextAction(_state: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const parsed = parseForm(pageTextSchema, formData);
  if (parsed.state) return parsed.state;
  await savePageText(actor, parsed.data);
  updateTag(CONTENT_TAG);
  redirect(`${editorUrl("text")}&saved=1`);
}

const kind = z.enum(["item", "quote"]);

export async function setVisibleAction(contentKind: ContentKind, id: string, visible: boolean): Promise<void> {
  const actor = await requireActor({ admin: true });
  await setContentVisible(actor, kind.parse(contentKind), uuid.parse(id), z.boolean().parse(visible));
  updateTag(CONTENT_TAG);
  refresh();
}

export async function moveAction(contentKind: ContentKind, id: string, direction: "up" | "down"): Promise<void> {
  const actor = await requireActor({ admin: true });
  await moveContent(actor, kind.parse(contentKind), uuid.parse(id), z.enum(["up", "down"]).parse(direction));
  updateTag(CONTENT_TAG);
  refresh();
}

export async function deleteAction(contentKind: ContentKind, tab: string, id: string): Promise<void> {
  const actor = await requireActor({ admin: true });
  if (tab !== "quotes") section(tab);
  await deleteContent(actor, kind.parse(contentKind), uuid.parse(id));
  updateTag(CONTENT_TAG);
  redirect(editorUrl(tab));
}
