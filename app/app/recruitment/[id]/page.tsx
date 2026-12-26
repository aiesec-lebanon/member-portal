import { Check, ChevronDown, ChevronRight, CircleAlert, CopyCheck, ExternalLink, FileText, History, Mail, MoreHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { type Applicant, applicantEmails, getApplicant, interviewerChoices } from "@/lib/data/recruitment/applicant";
import { recruitingOffices } from "@/lib/data/recruitment/board";
import { beirutDay, birthdayWithAge, dayMonth, dayTime, firstName, initials } from "@/lib/format";
import { OUTCOMES } from "@/lib/recruitment/defaults";
import { beirutInput } from "@/lib/recruitment/inputs";

import { decideAction, deleteApplicationAction, moveAction, transferAction } from "../actions";
import { boardHref } from "../LcBoard";
import s from "../recruitment.module.css";
import { ScheduleForm, TaskLinkForm } from "./forms";

export const metadata: Metadata = { title: "Applicant" };

const DAY = 86_400_000;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const actor = await requireActor();
  try {
    return { actor, a: await getApplicant(actor, id) };
  } catch (error) {
    if (error instanceof Forbidden) notFound();
    throw error;
  }
}

function Scores({ a }: { a: Applicant }) {
  if (!a.scores) {
    return (
      <p className={s.cardText}>
        Others&apos; scores show once you save yours.{" "}
        <Link href={`/app/recruitment/interviews?i=${a.myInterviewId}`}>Your scorecard</Link>
      </p>
    );
  }
  if (a.scores.cards === 0) return <p className={`${s.cardText} t-muted`}>No scorecards yet.</p>;
  return (
    <>
      {a.scores.overall !== null && (
        <div className={s.scoreTotal}>
          <strong>{a.scores.overall.toFixed(1)}</strong>
          <span>of 4, average of {a.scores.cards === 1 ? "1 scorecard" : `${a.scores.cards} scorecards`}</span>
        </div>
      )}
      <ul className={s.scores}>
        {a.scores.criteria.map((c) => (
          <li key={c.id}>
            <span>{c.name}</span>
            {c.average === null ? (
              <span className="t-subtle">Not scored</span>
            ) : (
              <span className={s.pips} role="img" aria-label={`${c.average.toFixed(1)} of 4`}>
                {[1, 2, 3, 4].map((n) => (
                  <i key={n} className={n <= Math.round(c.average!) ? s.on : undefined} />
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
      {a.notes.length > 0 && (
        <div className={s.notes}>
          {a.notes.map((n, i) => (
            <p key={i}>
              <strong>{n.name}</strong>
              {n.note}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

export default async function ApplicantPage(props: PageProps<"/app/recruitment/[id]">) {
  const { id } = await props.params;
  const confirming = (await props.searchParams).confirm === "delete";
  const { actor, a } = await load(id);
  const [emails, choices, offices] = await Promise.all([
    a.canMove ? applicantEmails(actor, a) : [],
    a.canMove && a.office ? interviewerChoices(a.office.id) : [],
    a.canTransfer ? recruitingOffices(actor) : [],
  ]);
  const today = beirutDay(new Date());
  const decided = OUTCOMES.find((o) => o.key === a.outcome);
  const due = a.task?.sentAt && a.task.dueDays ? new Date(a.task.sentAt.getTime() + a.task.dueDays * DAY) : null;
  const back = boardHref({ round: a.round?.id, lc: a.office?.id ?? "none" });

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href={back}>Recruitment</Link>
        <ChevronRight className="ic" aria-hidden />
        <span>{a.round?.name ?? "No round"}</span>
      </nav>
      <div className={s.applicantHead}>
        <span className="avatar avatar-blue avatar-lg" aria-hidden="true">
          {initials(a.fullName)}
        </span>
        <div>
          <h1 className="t-title">{a.fullName}</h1>
          <p className="t-muted">
            {[a.area, a.office?.label ?? "No committee"].filter(Boolean).join(" · ")}{" "}
            {a.twice && (
              <span className="tag tag-warning">
                <CopyCheck className="ic" aria-hidden />
                Applied twice
              </span>
            )}{" "}
            {a.keptFrom && (
              <span className="tag tag-teal">
                <History className="ic" aria-hidden />
                Kept from {a.keptFrom}
              </span>
            )}
          </p>
        </div>
        <div className={s.headActions} data-tour="applicant-actions">
          {emails.length > 0 && (
            <details className={s.menuWrap}>
              <summary className={buttonClass({ variant: "secondary" })}>
                <Mail className="ic" aria-hidden />
                Email
                <ChevronDown className="ic" aria-hidden />
              </summary>
              <div className={`card ${s.menu}`}>
                {emails.map((e) => (
                  <a key={e.kind} href={e.href}>
                    {e.label}
                  </a>
                ))}
              </div>
            </details>
          )}
          {decided && <span className={decided.key === "JOINED" ? "tag tag-success" : "tag tag-neutral"}>{decided.label}</span>}
          {a.canMove && !decided && a.office && (
            <>
              <form action={decideAction.bind(null, a.id, "NOT_SELECTED")}>
                <button type="submit" className={buttonClass({ variant: "secondary" })}>
                  Not selected
                </button>
              </form>
              <form action={decideAction.bind(null, a.id, "JOINED")}>
                <button type="submit" className={buttonClass({})}>
                  <Check className="ic" aria-hidden />
                  Joined
                </button>
              </form>
            </>
          )}
          {a.canMove && (
            <details className={s.menuWrap}>
              <summary className={buttonClass({ variant: "ghost", icon: true })} aria-label="More actions">
                <MoreHorizontal className="ic" aria-hidden />
              </summary>
              <div className={`card ${s.menu}`}>
                {decided ? (
                  <form action={decideAction.bind(null, a.id, null)}>
                    <button type="submit">Take back the decision</button>
                  </form>
                ) : (
                  <form action={decideAction.bind(null, a.id, "WITHDREW")}>
                    <button type="submit">Withdrew</button>
                  </form>
                )}
                {a.canDelete && (
                  <>
                    <hr />
                    <Link href={`/app/recruitment/${a.id}?confirm=delete`}>Delete, at their request</Link>
                  </>
                )}
                {a.canTransfer && (
                  <>
                    <hr />
                    <form action={transferAction.bind(null, a.id)} className={s.cardBody}>
                      <label className="field">
                        <span className="t-label">Move to another LC</span>
                        <select className="select" name="officeId" defaultValue={a.office?.id ?? ""} required>
                          <option value="" disabled>
                            Choose an LC
                          </option>
                          {offices.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                        Move
                      </button>
                    </form>
                  </>
                )}
              </div>
            </details>
          )}
        </div>
      </div>

      {confirming && a.canDelete && (
        <div className="alert alert-warning" role="alert">
          <div className={s.confirm}>
            <p>
              <strong>Delete {a.fullName}&apos;s application?</strong> Only when they ask. You can&apos;t undo this.
              {a.cvUrl && " Their CV stays in Drive and is added to the CVs to delete."}
            </p>
            <div className={s.headActions}>
              <form action={deleteApplicationAction.bind(null, a.id, back)}>
                <button type="submit" className={buttonClass({ variant: "ink" })}>
                  Delete application
                </button>
              </form>
              <Link href={`/app/recruitment/${a.id}`} className={buttonClass({ variant: "ghost" })}>
                Cancel
              </Link>
            </div>
          </div>
        </div>
      )}
      {a.outcome === "JOINED" && (
        <div className="alert alert-info" role="status">
          <CircleAlert className="ic" aria-hidden />
          <p>Add {firstName(a.fullName)} in EXPA so they can sign in to the portal.</p>
        </div>
      )}
      {!a.office && (
        <div className="alert alert-warning" role="status">
          <CircleAlert className="ic" aria-hidden />
          <p>Their university matched no LC. Move them to the right one from the ⋯ menu.</p>
        </div>
      )}

      {a.track.length > 0 && (
        <ol className={s.track} data-tour="track">
          {a.track.map((t) => {
            const inner = (
              <>
                <span className={s.dot}>{t.done && <Check className="ic" aria-hidden />}</span>
                <strong>{t.name}</strong>
                {t.reachedAt && <span>{dayMonth(t.reachedAt)}</span>}
              </>
            );
            return (
              <li key={t.id} aria-current={t.current ? "step" : undefined} className={t.done ? s.done : undefined}>
                {a.canMove && !t.current ? (
                  <form action={moveAction.bind(null, a.id, t.id)}>
                    <button type="submit" aria-label={`Move to ${t.name}`}>
                      {inner}
                    </button>
                  </form>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className={s.applicantGrid}>
        <div className={s.stack}>
          <section className="card" data-tour="interview">
            <div className="card-head">
              <h2 className="t-h3">Interview</h2>
              <span className="t-sm t-muted">
                {[a.interviewAt && dayTime(a.interviewAt), a.interviewers.map((i) => i.name).join(", ")].filter(Boolean).join(" · ") || "Not set"}
              </span>
            </div>
            <Scores a={a} />
            {a.myInterviewId && a.scores && (
              <p className={s.cardText}>
                <Link href={`/app/recruitment/interviews?i=${a.myInterviewId}`}>Your scorecard</Link>
              </p>
            )}
            {a.canMove && a.office && (
              <details className={s.cardBody}>
                <summary className={buttonClass({ variant: "secondary", size: "sm" })}>{a.interviewAt || a.interviewers.length ? "Change" : "Set the time and interviewers"}</summary>
                <ScheduleForm
                  id={a.id}
                  interviewAt={beirutInput(a.interviewAt)}
                  choices={choices}
                  picked={a.interviewers.map((i) => i.personId)}
                  locked={a.interviewers.filter((i) => i.saved).map((i) => i.personId)}
                />
              </details>
            )}
          </section>
          {a.task && (
            <section className="card">
              <div className="card-head">
                <h2 className="t-h3">Task</h2>
                {a.task.sentAt && (
                  <span className="t-sm t-muted">
                    Sent {dayMonth(a.task.sentAt)}
                    {due && ` · due ${dayMonth(due)}`}
                  </span>
                )}
              </div>
              <div className={s.cardBody}>
                {a.task.text && <p>{a.task.text}</p>}
                {a.taskLink && (
                  <a href={a.taskLink} className={s.fileLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="ic" aria-hidden />
                    {firstName(a.fullName)}&apos;s answer
                  </a>
                )}
                {a.canMove && <TaskLinkForm id={a.id} value={a.taskLink ?? ""} />}
              </div>
            </section>
          )}
        </div>
        <section className="card" data-tour="answers">
          <div className="card-head">
            <h2 className="t-h3">Answers</h2>
            <span className="t-sm t-muted">Applied {dayMonth(a.submittedAt)}</span>
          </div>
          <dl className={s.answers}>
            <dt>Email</dt>
            <dd>{a.email ?? <span className="t-subtle">Missing</span>}</dd>
            {a.phone && (
              <>
                <dt>Phone</dt>
                <dd>{a.phone}</dd>
              </>
            )}
            {a.birthday && (
              <>
                <dt>Date of birth</dt>
                <dd>{birthdayWithAge(a.birthday, today)}</dd>
              </>
            )}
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
            {a.keep && (
              <>
                <dt>Next round</dt>
                <dd>Keep my application if I&apos;m not selected</dd>
              </>
            )}
          </dl>
          {a.cvUrl ? (
            <a href={a.cvUrl} className={s.fileLink} target="_blank" rel="noopener noreferrer">
              <FileText className="ic" aria-hidden />
              CV, in Drive
            </a>
          ) : (
            <p className={`${s.fileLink} t-subtle`}>No CV</p>
          )}
        </section>
      </div>
    </>
  );
}
