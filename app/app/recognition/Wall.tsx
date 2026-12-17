import { Trash2 } from "lucide-react";

import { buttonClass } from "@/components/ui/Button";
import type { recognitionWall } from "@/lib/data/recognition";
import { VALUES } from "@/lib/engagement/values";
import { shortDate } from "@/lib/format";

import s from "../engagement.module.css";
import { deleteRecognitionAction } from "./actions";

export function Wall({ items, empty }: { items: Awaited<ReturnType<typeof recognitionWall>>; empty: string }) {
  if (items.length === 0) return <p className={s.wallEmpty}>{empty}</p>;
  return (
    <ul className={s.wall}>
      {items.map((r) => (
        <li key={r.id}>
          <blockquote>{r.message}</blockquote>
          <div>
            <span>
              <strong>{r.giver}</strong> to <strong>{r.receiver}</strong>
            </span>
            <span className="tag tag-teal">{VALUES[r.value]}</span>
            <span>{shortDate(r.createdAt)}</span>
          </div>
          {r.canDelete && (
            <form action={deleteRecognitionAction.bind(null, r.id)}>
              <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Delete recognition from ${r.giver} to ${r.receiver}`} title="Delete">
                <Trash2 className="ic" aria-hidden />
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
