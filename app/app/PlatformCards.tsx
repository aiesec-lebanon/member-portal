import Link from "next/link";

import s from "./engagement.module.css";

export function NewBugsCard({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="new-bugs">
      <div className="card-head">
        <h2 id="new-bugs">{count === 1 ? "A new bug report" : `${count} new bug reports`}</h2>
        <Link href="/app/admin/bugs" className="t-sm">
          Bug reports
        </Link>
      </div>
      <p className={s.body}>Nobody has looked at {count === 1 ? "it" : "them"} yet.</p>
    </section>
  );
}
