import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { reviewList, reviewOffices } from "@/lib/data/reviews";
import type { ReviewKind } from "@/lib/generated/prisma/enums";
import { roleLabel } from "@/lib/growth/rules";
import { REVIEW_KIND } from "@/lib/growth/values";

import { startReviewAction } from "../growth/actions";
import s from "../growth/growth.module.css";
import { stageLabel } from "../growth/parts";
import { first, toInt } from "../people/shared";

export const metadata: Metadata = { title: "Reviews" };

function Cell({ review, personId, officeId, kind, name }: { review: { id: string; stage: Parameters<typeof stageLabel>[0] } | null; personId: number; officeId: number; kind: ReviewKind; name: string }) {
  if (review) return <Link href={`/app/reviews/${review.id}`}>{stageLabel(review.stage, false)}</Link>;
  return (
    <form action={startReviewAction.bind(null, personId, officeId, kind)}>
      <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })} aria-label={`Start ${REVIEW_KIND[kind].toLowerCase()} for ${name}`}>
        Start
      </button>
    </form>
  );
}

export default async function ReviewsPage(props: PageProps<"/app/reviews">) {
  const actor = await requireActor();
  const offices = await reviewOffices(actor);
  if (offices.length === 0) notFound();
  const lc = toInt(first((await props.searchParams).lc));
  const office = offices.find((o) => o.id === lc) ?? offices[0];
  const { term, people } = await reviewList(actor, office.id);
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Reviews</h1>
          <p className="t-muted">Goals and reviews for the people you lead in {term}. Start a review when you&apos;re ready to talk; they write their part, you write yours.</p>
        </div>
        {offices.length > 1 && <SelectNav label="Committee" value={`/app/reviews?lc=${office.id}`} options={offices.map((o) => ({ href: `/app/reviews?lc=${o.id}`, label: o.label }))} />}
      </div>
      <section className="card" aria-labelledby="people">
        <div className="card-head">
          <h2 id="people">{office.label}</h2>
        </div>
        {people.length === 0 ? (
          <p className={s.empty}>Nobody here you review yet.</p>
        ) : (
          <div className={s.scroll}>
            <table className={s.board}>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Goals done</th>
                  <th scope="col">{REVIEW_KIND.MID}</th>
                  <th scope="col">{REVIEW_KIND.END}</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/app/growth/${p.id}`}>{p.fullName}</Link>
                      <div className={s.why}>{roleLabel(p.role)}</div>
                    </td>
                    <td>{p.goals === 0 ? "No goals yet" : `${p.done} of ${p.goals}`}</td>
                    <td>
                      <Cell review={p.mid} personId={p.id} officeId={office.id} kind="MID" name={p.fullName} />
                    </td>
                    <td>
                      <Cell review={p.end} personId={p.id} officeId={office.id} kind="END" name={p.fullName} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
