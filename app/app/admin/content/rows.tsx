import { ArrowDown, ArrowUp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import type { SectionDef } from "@/lib/content/sections";
import { photoFor } from "@/lib/content/photos";
import type { ContentKind, Item, Quote } from "@/lib/data/content";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

import { moveAction, setVisibleAction } from "./actions";
import styles from "./editor.module.css";

type RowProps = {
  kind: ContentKind;
  id: string;
  label: string;
  visible: boolean;
  canShow: boolean;
  selected: boolean;
  first: boolean;
  last: boolean;
  media: ReactNode;
  children: ReactNode;
};

function Row({ kind, id, label, visible, canShow, selected, first, last, media, children }: RowProps) {
  return (
    <li className={cn(styles.item, selected && styles.selected)}>
      <div className={styles.move}>
        <form action={moveAction.bind(null, kind, id, "up")}>
          <button type="submit" disabled={first} aria-label={`Move ${label} up`}>
            <ArrowUp className="ic" aria-hidden />
          </button>
        </form>
        <form action={moveAction.bind(null, kind, id, "down")}>
          <button type="submit" disabled={last} aria-label={`Move ${label} down`}>
            <ArrowDown className="ic" aria-hidden />
          </button>
        </form>
      </div>
      {media}
      <div className={styles.text}>{children}</div>
      <form className={styles.end} action={setVisibleAction.bind(null, kind, id, !visible)}>
        <button className="switch" type="submit" role="switch" aria-checked={visible} aria-label={`Show ${label} on the site`} disabled={!visible && !canShow} />
        <span aria-hidden="true">{visible ? "Shown" : "Hidden"}</span>
      </form>
    </li>
  );
}

const editHref = (tab: string, id: string) => `/app/admin/content?tab=${tab}&edit=${id}#editor`;

export function ItemRows({ def, items, selectedId }: { def: SectionDef; items: Item[]; selectedId: string | null }) {
  return (
    <ul className={styles.rows}>
      {items.map((item, i) => {
        const photo = photoFor(item.image);
        const isStat = def.section === "STAT";
        const mark = isStat ? item.title : def.section === "UNIVERSITY" ? item.note : String(i + 1);
        const sub = isStat ? null : item.note || item.body;
        return (
          <Row
            key={item.id}
            kind="item"
            id={item.id}
            label={isStat ? `${item.title} ${item.body}` : item.title}
            visible={item.visible}
            canShow
            selected={item.id === selectedId}
            first={i === 0}
            last={i === items.length - 1}
            media={photo ? <Image className={styles.thumb} src={photo.src} alt="" width={40} height={40} /> : <span className={styles.mark}>{mark}</span>}
          >
            <Link href={editHref(def.tab, item.id)}>{isStat ? item.body : item.title}</Link>
            {sub && <p className={cn(styles.by, styles.quote)}>{sub}</p>}
          </Row>
        );
      })}
    </ul>
  );
}

export const hasConsent = (q: Quote) => Boolean(q.consentGivenOn && q.consentVersion);

export function QuoteRows({ quotes, selectedId }: { quotes: Quote[]; selectedId: string | null }) {
  return (
    <ul className={styles.rows}>
      {quotes.map((q, i) => (
        <Row
          key={q.id}
          kind="quote"
          id={q.id}
          label={`the quote by ${q.displayName}`}
          visible={q.visible}
          canShow={hasConsent(q)}
          selected={q.id === selectedId}
          first={i === 0}
          last={i === quotes.length - 1}
          media={
            <span className="avatar avatar-blue" aria-hidden="true">
              {initials(q.displayName)}
            </span>
          }
        >
          <Link className={styles.quote} href={editHref("quotes", q.id)}>
            {q.quote}
          </Link>
          <p className={styles.by}>
            {q.displayName}, {q.role}
            {hasConsent(q) ? <span className="tag tag-success">Consent on file</span> : <span className="tag tag-warning">Consent missing</span>}
          </p>
        </Row>
      ))}
    </ul>
  );
}
