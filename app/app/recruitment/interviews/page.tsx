import { Check, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { z } from "zod";

import { NO_RIGHTS, hasAny } from "@/lib/access/rights";
import { requireActor } from "@/lib/auth/server";
import { getScorecard, myInterviews } from "@/lib/data/recruitment/interviews";
import { dayMonth, dayTime, initials } from "@/lib/format";

import { first } from "../../people/shared";
import s from "../recruitment.module.css";
import { ScorecardForm } from "./ScorecardForm";

export const metadata: Metadata = { title: "Your interviews" };

export default async function InterviewsPage(props: PageProps<"/app/recruitment/interviews">) {
  const actor = await requireActor();
  if (!hasAny((actor.rights ?? NO_RIGHTS).interview)) notFound();
  const list = await myInterviews(actor);
  const asked = first((await props.searchParams).i);
  const open = list.find((i) => i.id === asked) ?? list.find((i) => !i.saved && !i.decided) ?? list[0];
  const card = open && z.uuid().safeParse(open.id).success ? await getScorecard(actor, open.id) : null;
  const a = card?.applicant;

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Your interviews</h1>
      </div>
      {list.length === 0 || !card || !a ? (
        <p className={s.empty}>No interviews yet. They show here once someone adds you as an interviewer.</p>
      ) : (
        <div className={s.interviewGrid}>
          <ul className={s.interviewList}>
            {list.map((i) => (
              <li key={i.id} aria-current={i.id === card.id ? "true" : undefined}>
                <span className="avatar avatar-blue" aria-hidden="true">
                  {initials(i.name)}
                </span>
                <Link href={`/app/recruitment/interviews?i=${i.id}`}>
                  <strong>{i.name}</strong>
                  {i.interviewAt ? dayTime(i.interviewAt) : "Time not set"}
                </Link>
                {i.saved && <Check className="ic" aria-label="Scored" />}
              </li>
            ))}
          </ul>
          <section className="card card-pad">
            <div className={s.scoreHead}>
              <div>
                <h2 className="t-h3">{a.fullName}</h2>
                <p className="t-sm t-muted">{[a.area, `applied ${dayMonth(a.submittedAt)}`].filter(Boolean).join(" · ")}</p>
              </div>
              {a.cvUrl && (
                <a href={a.cvUrl} className={s.fileLink} target="_blank" rel="noopener noreferrer">
                  <FileText className="ic" aria-hidden />
                  CV
                </a>
              )}
            </div>
            <details className={s.answersBox}>
              <summary>Answers</summary>
              <dl className={s.answers}>
                {a.university && (
                  <>
                    <dt>University</dt>
                    <dd>{a.university}</dd>
                  </>
                )}
                {a.fieldOfStudy && (
                  <>
                    <dt>Field of study</dt>
                    <dd>{a.fieldOfStudy}</dd>
                  </>
                )}
                {a.motivation && (
                  <>
                    <dt>Why AIESEC?</dt>
                    <dd>{a.motivation}</dd>
                  </>
                )}
                {a.otherAnswers.map((o, i) => (
                  <Fragment key={i}>
                    <dt>{o.label}</dt>
                    <dd>{o.value}</dd>
                  </Fragment>
                ))}
              </dl>
              {a.taskLink && (
                <a href={a.taskLink} className={s.fileLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="ic" aria-hidden />
                  Task answer
                </a>
              )}
            </details>
            <ScorecardForm key={card.id} id={card.id} criteria={card.criteria} scores={card.scores} note={card.note} saved={card.saved} />
          </section>
        </div>
      )}
    </>
  );
}
