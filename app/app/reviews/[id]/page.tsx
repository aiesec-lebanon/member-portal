import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, ChoiceField, SaveButton, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getReview } from "@/lib/data/reviews";
import { firstName, shortDate } from "@/lib/format";
import { GOAL_STATUS, QUALITIES, QUALITY_LEVEL, type QualityLevel, REVIEW_KIND } from "@/lib/growth/values";

import { deleteReviewAction, discussedAction, savePartAction } from "../../growth/actions";
import s from "../../growth/growth.module.css";
import { STATUS_TAG, stageLabel } from "../../growth/parts";

export const metadata: Metadata = { title: "Review" };

type Review = NonNullable<Awaited<ReturnType<typeof getReview>>>;
type Part = NonNullable<Review["selfPart"]>;

const LEVEL_TAG: Record<QualityLevel, string> = { STRENGTH: "tag-teal", GROWING: "tag-blue", FOCUS: "tag-neutral" };
const LEVELS = Object.entries(QUALITY_LEVEL).map(([value, label]) => ({ value, label }));

function PartForm({ id, side, part, seenBy }: { id: string; side: "SELF" | "LEADER"; part: Part | null; seenBy: string }) {
  return (
    <ActionForm action={savePartAction.bind(null, id, side)} className={s.part}>
      <p className="t-muted">{seenBy} sees it as soon as you save. You can change it until the review is marked discussed.</p>
      <TextField name="wentWell" label="What went well" value={part?.wentWell ?? ""} long max={1000} required />
      <TextField name="workOn" label="What to work on" value={part?.workOn ?? ""} long max={1000} required />
      <div className={s.qualityFields}>
        {QUALITIES.map((q) => (
          <ChoiceField key={q.key} name={q.key} label={q.label} hint={q.hint} className="chips" value={part?.[q.key] ?? undefined} options={LEVELS} />
        ))}
      </div>
      {side === "LEADER" && <TextField name="nextSteps" label="Next steps" hint="Optional. What you agree to do before the next review." value={part?.nextSteps ?? ""} long max={1000} />}
      <div>
        <SaveButton>Save</SaveButton>
      </div>
    </ActionForm>
  );
}

function PartView({ part }: { part: Part }) {
  return (
    <div className={s.part}>
      <dl>
        <div>
          <dt>What went well</dt>
          <dd>{part.wentWell}</dd>
        </div>
        <div>
          <dt>What to work on</dt>
          <dd>{part.workOn}</dd>
        </div>
        <div>
          <dt>Leadership qualities</dt>
          <dd>
            <ul className={s.qualities}>
              {QUALITIES.map((q) => {
                const level = part[q.key];
                return (
                  <li key={q.key}>
                    <span>{q.label}</span>
                    {level ? <span className={`tag ${LEVEL_TAG[level]}`}>{QUALITY_LEVEL[level]}</span> : <span className="t-subtle">Not rated</span>}
                  </li>
                );
              })}
            </ul>
          </dd>
        </div>
        {part.nextSteps && (
          <div>
            <dt>Next steps</dt>
            <dd>{part.nextSteps}</dd>
          </div>
        )}
      </dl>
      <p className="t-sm t-muted">
        {part.author ? `${part.author.fullName}, ` : ""}
        {shortDate(part.updatedAt)}
      </p>
    </div>
  );
}

export default async function ReviewPage(props: PageProps<"/app/reviews/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let review: Review | null;
  try {
    review = await getReview(actor, id);
  } catch (error) {
    if (error instanceof Forbidden) notFound();
    throw error;
  }
  if (!review) notFound();
  const name = firstName(review.person.fullName);
  const self = review.self;
  const growth = self ? "/app/growth" : `/app/growth/${review.person.id}`;

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={self ? "/app/growth?tab=reviews" : "/app/reviews"}>{self ? "Your growth" : "Reviews"}</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{REVIEW_KIND[review.kind]}</span>
          </nav>
          <h1 className="t-title">{REVIEW_KIND[review.kind]}</h1>
          <p className="t-muted">
            {self ? "Yours" : review.person.fullName}, {review.term}, {review.office}.{review.startedBy && ` Started by ${review.startedBy} on ${shortDate(review.startedAt)}.`}
          </p>
        </div>
      </div>
      <div className={s.layout}>
        <div className={s.stack}>
          <section className="card" aria-labelledby="self-part">
            <div className="card-head">
              <h2 id="self-part">{self ? "Your part" : `${name}'s part`}</h2>
            </div>
            {review.canWriteSelf ? (
              <PartForm id={review.id} side="SELF" part={review.selfPart} seenBy="Your leader" />
            ) : review.selfPart ? (
              <PartView part={review.selfPart} />
            ) : (
              <p className={s.empty}>{name} hasn&apos;t written their part yet.</p>
            )}
          </section>
          <section className="card" aria-labelledby="leader-part">
            <div className="card-head">
              <h2 id="leader-part">{review.canWriteLeader ? "Your part as their leader" : "Leader's part"}</h2>
            </div>
            {review.canWriteLeader ? (
              <PartForm id={review.id} side="LEADER" part={review.leaderPart} seenBy={name} />
            ) : review.leaderPart ? (
              <PartView part={review.leaderPart} />
            ) : (
              <p className={s.empty}>{self ? "Your leader hasn't written theirs yet." : "Not written yet."}</p>
            )}
          </section>
        </div>
        <div className={s.stack}>
          <section className="card" aria-labelledby="stands">
            <div className="card-head">
              <h2 id="stands">Where it stands</h2>
            </div>
            <div className={s.body}>
              <p>{review.discussedAt ? `Discussed on ${shortDate(review.discussedAt)}.` : stageLabel(review.stage, self)}</p>
              {review.canDiscuss && (
                <form action={discussedAction.bind(null, review.id)} className={s.editForm}>
                  <p className="t-sm t-muted">After you&apos;ve talked. Neither part can change after this.</p>
                  <div>
                    <button type="submit" className={buttonClass({ variant: "primary", size: "sm" })}>
                      Mark as discussed
                    </button>
                  </div>
                </form>
              )}
              {review.canDelete && (
                <form action={deleteReviewAction.bind(null, review.id)}>
                  <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                    Delete review
                  </button>
                </form>
              )}
            </div>
          </section>
          <section className="card" aria-labelledby="term-goals">
            <div className="card-head">
              <h2 id="term-goals">Goals for {review.term}</h2>
              <Link href={growth} className="t-sm">
                {self ? "Your goals" : `${name}'s goals`}
              </Link>
            </div>
            {review.goals.length === 0 ? (
              <p className={s.empty}>No goals set for this term.</p>
            ) : (
              <ul className={s.list}>
                {review.goals.map((g) => (
                  <li key={g.id}>
                    <div className={s.itemHead}>
                      <span>{g.title}</span>
                      <span className={`tag ${STATUS_TAG[g.status]}`}>{GOAL_STATUS[g.status]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
