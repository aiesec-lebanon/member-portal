import { CircleCheck, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { SECTIONS, sectionByTab } from "@/lib/content/sections";
import { PAGE_TEXT_KEYS } from "@/lib/content/text";
import { type ContentKind, getContentEditor } from "@/lib/data/content";
import { dayTime, initials, officeLabel, publicOfficeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import { deleteAction, saveItemAction, savePageTextAction, saveQuoteAction } from "./actions";
import styles from "./editor.module.css";
import { ItemForm, PageTextForm, QuoteForm } from "./editor-forms";
import { ItemRows, QuoteRows } from "./rows";

export const metadata: Metadata = { title: "Public site" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const withArticle = (noun: string) => `${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}`;
const url = (params: Record<string, string>) => `/app/admin/content?${new URLSearchParams(params)}`;

function DeleteConfirm({ kind, tab, id, noun }: { kind: ContentKind; tab: string; id: string; noun: string }) {
  return (
    <div className={cn("alert alert-warning", styles.confirm)} role="alert">
      <p>
        <strong>Delete this {noun}?</strong> It comes off the site straight away and can&apos;t be brought back.
      </p>
      <form action={deleteAction.bind(null, kind, tab, id)} className={styles.actions}>
        <button type="submit" className={buttonClass({ variant: "ink" })}>
          Delete {noun}
        </button>
        <Link href={`${url({ tab, edit: id })}#editor`} className={buttonClass({ variant: "ghost" })}>
          Keep it
        </Link>
      </form>
    </div>
  );
}

const deleteLink = (tab: string, id: string) => (
  <Link href={`${url({ tab, edit: id, confirm: "delete" })}#editor`} className={cn(buttonClass({ variant: "ghost" }), styles.danger)}>
    Delete
  </Link>
);

export default async function ContentPage(props: PageProps<"/app/admin/content">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "content.edit" })) notFound();

  const params = await props.searchParams;
  const tab = first(params.tab) ?? "quotes";
  const def = sectionByTab(tab);
  if (tab !== "quotes" && tab !== "text" && !def) notFound();

  const editor = await getContentEditor(actor);
  const tabs = [
    { tab: "quotes", label: "Member quotes", count: editor.quotes.length },
    ...SECTIONS.map((s) => ({ tab: s.tab, label: s.label, count: editor.sections[s.section].length })),
    { tab: "text", label: "Page text", count: PAGE_TEXT_KEYS.length },
  ];

  const entries = tab === "quotes" ? editor.quotes : def ? editor.sections[def.section] : [];
  const editParam = first(params.edit);
  const adding = editParam === "new" || (tab !== "text" && entries.length === 0);
  const selected = adding ? null : (entries.find((e) => e.id === editParam) ?? entries[0] ?? null);
  const confirming = Boolean(selected && first(params.confirm) === "delete");
  const noun = tab === "quotes" ? "quote" : (def?.noun ?? "");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Public site</h1>
          <p className="sub">Edit what visitors see on members.aieseclb.org. Saved changes show on the site within a minute.</p>
          {editor.lastChange && (
            <p className={cn("sub", styles.live)}>
              <span className={styles.dot} aria-hidden="true" />
              Last change on {dayTime(editor.lastChange.at)}
              {editor.lastChange.by && ` by ${editor.lastChange.by}`}
            </p>
          )}
        </div>
        <ButtonLink href="/" variant="secondary">
          View site
        </ButtonLink>
      </div>

      <nav className={cn("tabs", styles.tabs)} aria-label="Content types">
        {tabs.map((t) => (
          <Link key={t.tab} href={url({ tab: t.tab })} aria-current={t.tab === tab ? "page" : undefined}>
            {t.label}
            <span className={styles.count}>{t.count}</span>
          </Link>
        ))}
      </nav>

      {first(params.saved) === "1" && (
        <div className={cn("alert alert-info", styles.notice)} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Saved.</p>
        </div>
      )}

      {tab === "text" ? (
        <section className={cn("card", styles.textCard)} aria-label="Page text">
          <PageTextForm text={editor.text} action={savePageTextAction} />
        </section>
      ) : (
        <div className={styles.editor}>
          <div className={styles.items}>
            {entries.length === 0 ? (
              <p className={cn("card", styles.empty)}>Nothing here yet.</p>
            ) : tab === "quotes" ? (
              <QuoteRows quotes={editor.quotes} selectedId={selected?.id ?? null} />
            ) : (
              def && <ItemRows def={def} items={editor.sections[def.section]} selectedId={selected?.id ?? null} />
            )}
            <Link className={styles.add} href={`${url({ tab, edit: "new" })}#editor`}>
              <Plus className="ic" aria-hidden />
              Add {tab === "quotes" ? "a member quote" : withArticle(noun)}
            </Link>
            {tab === "quotes" && selected && "quote" in selected && (
              <section className={cn("card", styles.preview)} aria-labelledby="preview-title">
                <h3 id="preview-title">Preview on the site</h3>
                <figure>
                  <blockquote>{selected.quote}</blockquote>
                  <figcaption>
                    <span className="avatar avatar-blue" aria-hidden="true">
                      {initials(selected.displayName)}
                    </span>
                    <span>
                      <strong>{selected.displayName}</strong>
                      {selected.role}
                      {selected.office && `, ${publicOfficeLabel(selected.office)}`}
                    </span>
                  </figcaption>
                </figure>
              </section>
            )}
          </div>

          <section className={cn("card", styles.panel)} id="editor" aria-labelledby="editor-title">
            <h2 id="editor-title">{selected ? `Edit ${noun}` : `Add ${withArticle(noun)}`}</h2>
            {confirming && selected && <DeleteConfirm kind={tab === "quotes" ? "quote" : "item"} tab={tab} id={selected.id} noun={noun} />}
            {tab === "quotes" ? (
              <QuoteForm
                key={selected?.id ?? "new"}
                quote={selected && "quote" in selected ? { ...selected, officeId: selected.office?.id ?? null } : null}
                offices={editor.offices.map((o) => ({ value: String(o.id), label: officeLabel(o) }))}
                action={saveQuoteAction.bind(null, selected?.id ?? null)}
                extra={selected && deleteLink(tab, selected.id)}
              />
            ) : (
              def && (
                <ItemForm
                  key={selected?.id ?? "new"}
                  def={def}
                  item={selected && "title" in selected ? selected : null}
                  action={saveItemAction.bind(null, tab, selected?.id ?? null)}
                  extra={selected && deleteLink(tab, selected.id)}
                />
              )
            )}
          </section>
        </div>
      )}
    </>
  );
}
