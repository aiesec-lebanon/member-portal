import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";
import type { reviewCards } from "@/lib/data/reviews";
import { REVIEW_KIND } from "@/lib/growth/values";

import s from "./engagement.module.css";

type Cards = Awaited<ReturnType<typeof reviewCards>>;

const ASK = {
  none: (by: string | null) => `${by ?? "Your leader"} started it. Write your part; they see it when you save.`,
  leader: (by: string | null) => `${by ?? "Your leader"} wrote their part. Read it, then write yours.`,
  both: () => "Both parts are in. Talk it through, then mark it discussed.",
} as const;

export function ReviewCards({ cards }: { cards: Cards }) {
  const mine = cards.mine.filter((r) => r.stage === "none" || r.stage === "leader" || r.stage === "both");
  return (
    <>
      {mine.map((r) => (
        <section key={r.id} className={`card max-w-3xl ${s.homeCard}`} aria-labelledby={`review-${r.id}`}>
          <div className="card-head">
            <h2 id={`review-${r.id}`}>Your {REVIEW_KIND[r.kind].toLowerCase()}</h2>
          </div>
          <div className={s.body}>
            <p>{ASK[r.stage as keyof typeof ASK](r.by)}</p>
            <div>
              <ButtonLink href={`/app/reviews/${r.id}`} size="sm">
                {r.stage === "both" ? "Open review" : "Write your part"}
              </ButtonLink>
            </div>
          </div>
        </section>
      ))}
      {cards.toFinish.length > 0 && (
        <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="to-finish">
          <div className="card-head">
            <h2 id="to-finish">Reviews to finish</h2>
            <Link href="/app/reviews" className="t-sm">
              Reviews
            </Link>
          </div>
          <ul className={s.homeList}>
            {cards.toFinish.map((r) => (
              <li key={r.id}>
                <Link href={`/app/reviews/${r.id}`}>{r.fullName}</Link>
                <span className="t-sm t-muted">{REVIEW_KIND[r.kind]}, waiting for your part</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
