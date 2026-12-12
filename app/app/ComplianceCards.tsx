import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";
import type { policiesToAccept } from "@/lib/data/policies";

import s from "./engagement.module.css";

export function PoliciesCard({ items }: { items: Awaited<ReturnType<typeof policiesToAccept>> }) {
  if (items.length === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="policies">
      <div className="card-head">
        <h2 id="policies">{items.length === 1 ? "A policy to accept" : `${items.length} policies to accept`}</h2>
      </div>
      <div className={s.body}>
        <p>{items.map((p) => p.title).join(", ")}.</p>
        <div>
          <ButtonLink href="/app/policies">Read and accept</ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function NewConcernsCard({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="new-concerns">
      <div className="card-head">
        <h2 id="new-concerns">{count === 1 ? "A new concern" : `${count} new concerns`}</h2>
        <Link href="/app/cases" className="t-sm">
          Cases
        </Link>
      </div>
      <p className={s.body}>Nobody has taken {count === 1 ? "it" : "them"} yet.</p>
    </section>
  );
}
