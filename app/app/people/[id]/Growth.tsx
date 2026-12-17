import Link from "next/link";

import type { growthSummary } from "@/lib/data/growth-summary";
import { dayMonthUtc, functionName, termOf } from "@/lib/format";
import { AIMS, LEARNING_KIND, REVIEW_KIND } from "@/lib/growth/values";

import s from "../../growth/growth.module.css";
import { stageLabel } from "../../growth/parts";

export function Growth({ personId, firstName, data }: { personId: number; firstName: string; data: Awaited<ReturnType<typeof growthSummary>> }) {
  if (!data.read && data.learning.count === 0) return null;
  return (
    <section className="card" aria-labelledby="growth">
      <div className="card-head">
        <h2 id="growth">Growth</h2>
        {data.read && (
          <Link href={`/app/growth/${personId}`} className="t-sm">
            Open {firstName}&apos;s growth
          </Link>
        )}
      </div>
      <div className={s.part}>
        <dl className={s.summary}>
          {data.goals && (
            <div>
              <dt>Goals for {termOf(new Date())}</dt>
              <dd>{data.goals.total === 0 ? "None set yet" : `${data.goals.done} of ${data.goals.total} done`}</dd>
            </div>
          )}
          {data.read && (
            <div>
              <dt>Latest review</dt>
              <dd>
                {data.review ? (
                  <Link href={`/app/reviews/${data.review.id}`}>
                    {REVIEW_KIND[data.review.kind]}, {data.review.term}: {stageLabel(data.review.stage, false)}
                  </Link>
                ) : (
                  "None yet"
                )}
              </dd>
            </div>
          )}
          {data.plan && (
            <div>
              <dt>Next term</dt>
              <dd>
                {AIMS[data.plan.aim]}
                {data.plan.function && `, ${functionName(data.plan.function)}`}
              </dd>
            </div>
          )}
          <div>
            <dt>Learning</dt>
            <dd>
              {data.learning.count === 0
                ? "Nothing recorded yet"
                : data.learning.added.length === 0
                  ? `${data.learning.count} trainings attended`
                  : data.learning.added.map((l) => `${l.title} (${LEARNING_KIND[l.kind].toLowerCase()}, ${dayMonthUtc(l.on)})`).join("\n")}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
