import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { getJourney } from "@/lib/data/onboarding";
import { dayMonth, dayMonthUtc, initials, shortDate } from "@/lib/format";
import { KINDS, REASONS } from "@/lib/onboarding/defaults";

import { buddyAction, tickAction } from "../actions";
import s from "../onboarding.module.css";
import { SurveyForm } from "./SurveyForm";

export const metadata: Metadata = { title: "Checklist" };

type Journey = NonNullable<Awaited<ReturnType<typeof getJourney>>>;
type Task = Journey["tasks"][number];

function Tick({ task }: { task: Task }) {
  const done = Boolean(task.doneAt);
  if (!task.canTick) {
    return (
      <span className={`${s.still} ${done ? s.isDone : ""}`}>
        {done ? <CircleCheck className="ic" aria-label="Done" /> : <Circle className="ic" aria-label="Not done" />}
      </span>
    );
  }
  return (
    <form action={tickAction.bind(null, task.id, !done)}>
      <button type="submit" className={s.tick} aria-pressed={done} aria-label={`Done: ${task.title}`}>
        {done ? <CircleCheck className="ic" aria-hidden /> : <Circle className="ic" aria-hidden />}
      </button>
    </form>
  );
}

function Tasks({ journey }: { journey: Journey }) {
  const forWhom = (f: Task["forWhom"]) => (f === "MXP" ? "MXP team" : journey.isSelf ? "You" : "Them");
  return (
    <section className="card" aria-labelledby="tasks">
      <div className="card-head">
        <h2 id="tasks">Tasks</h2>
      </div>
      <ul className={s.tasks}>
        {journey.tasks.map((t) => (
          <li key={t.id} className={t.doneAt ? s.done : undefined}>
            <Tick task={t} />
            <div>
              <strong>{t.link ? <Link href={t.link}>{t.title}</Link> : t.title}</strong>
              {t.details && <span className="t-sm">{t.details}</span>}
              <span className={s.meta}>
                {t.doneAt ? (
                  <>
                    Done {dayMonth(t.doneAt)}
                    {t.doneBy && !journey.isSelf ? ` by ${t.doneBy}` : ""}
                  </>
                ) : (
                  <span className={t.overdue ? s.late : undefined}>
                    {t.overdue ? "Overdue since" : "Due"} {dayMonthUtc(t.dueOn)}
                  </span>
                )}
              </span>
            </div>
            <span className={`tag ${t.forWhom === "MXP" ? "tag-neutral" : "tag-blue"}`}>{forWhom(t.forWhom)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Buddy({ journey }: { journey: Journey }) {
  return (
    <section className="card" aria-labelledby="buddy">
      <div className="card-head">
        <h2 id="buddy">Buddy</h2>
      </div>
      <div className={s.cardBody}>
        {journey.buddy ? (
          <p className={s.buddy}>
            <span className="avatar avatar-teal" aria-hidden="true">
              {initials(journey.buddy.fullName)}
            </span>
            {journey.buddy.fullName}
          </p>
        ) : (
          <p className="t-muted">{journey.canManage ? "Pick someone from the committee who has been around for a term or more." : "Your MXP team picks one for you."}</p>
        )}
        {journey.buddyChoices.length > 0 && (
          <form action={buddyAction.bind(null, journey.id)} className={s.buddyForm}>
            <div className="field">
              <label htmlFor="buddyId">{journey.buddy ? "Change buddy" : "Buddy"}</label>
              <select id="buddyId" name="buddyId" className="select" defaultValue={journey.buddy?.id ?? ""}>
                <option value="">No buddy</option>
                {journey.buddyChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className={buttonClass({ variant: "secondary" })}>
              Save
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Survey({ journey }: { journey: Journey }) {
  const { survey } = journey;
  return (
    <section className="card" aria-labelledby="survey" id="exit-survey">
      <div className="card-head">
        <h2 id="survey">Exit survey</h2>
        {survey && <span className="t-sm t-muted">Sent {dayMonth(survey.savedAt)}</span>}
      </div>
      {journey.isSelf ? (
        <SurveyForm journeyId={journey.id} saved={survey} />
      ) : survey ? (
        <dl className={`${s.answers} ${s.cardBody}`}>
          <dt>Main reason</dt>
          <dd>{REASONS[survey.reason]}</dd>
          <dt>Would recommend</dt>
          <dd>{survey.recommend} of 10</dd>
          {survey.comment && (
            <>
              <dt>Also said</dt>
              <dd className={s.text}>{survey.comment}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className={`${s.cardBody} t-muted`}>Not sent yet.</p>
      )}
    </section>
  );
}

function Handover({ journey }: { journey: Journey }) {
  return (
    <section className="card" aria-labelledby="handover">
      <div className="card-head">
        <h2 id="handover">Handover</h2>
      </div>
      <div className={s.cardBody}>
        {journey.isSelf ? (
          <>
            <p className="t-muted">What the next person in your role needs to know. They see it when they take the role.</p>
            <div>
              <ButtonLink href="/app/handover" variant="secondary">
                Write your handover
              </ButtonLink>
            </div>
          </>
        ) : journey.handovers.length > 0 ? (
          journey.handovers.map((h) => (
            <div key={h.title}>
              <p className="t-sm t-muted">
                {h.title} · saved {dayMonth(h.updatedAt)}
              </p>
              <p className={s.text}>{h.body}</p>
            </div>
          ))
        ) : (
          <p className="t-muted">Not written yet.</p>
        )}
      </div>
    </section>
  );
}

export default async function JourneyPage(props: PageProps<"/app/onboarding/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  const journey = /^[0-9a-f-]{36}$/i.test(id) ? await getJourney(actor, id) : null;
  if (!journey) notFound();
  const leaving = journey.kind === "OFFBOARDING";
  const list = `/app/onboarding?lc=${journey.officeId}${leaving ? "&kind=leaving" : ""}`;

  return (
    <>
      {journey.canManage && (
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/app/onboarding">Onboarding</Link>
          <ChevronRight className="ic" aria-hidden />
          <Link href={list}>{leaving ? "Leavers" : "Newcomers"}</Link>
        </nav>
      )}
      <div className={s.journeyHead}>
        <span className="avatar avatar-lg avatar-blue" aria-hidden="true">
          {initials(journey.person.fullName)}
        </span>
        <div>
          <h1 className="t-title">{journey.isSelf ? (leaving ? "Before you go" : "Your first weeks") : journey.person.fullName}</h1>
          <p>
            {KINDS[journey.kind]}, {journey.office}. {leaving ? "Last role ended" : "First role started"} {shortDate(journey.startsOn)}.
            {journey.closedAt && ` Finished ${shortDate(journey.closedAt)}.`}
          </p>
        </div>
        <div className={s.journeyProgress}>
          <span className="meter" aria-hidden="true">
            <span style={{ width: `${journey.total ? Math.round((journey.done / journey.total) * 100) : 0}%` }} />
          </span>
          <span>
            {journey.done} of {journey.total} done{journey.overdue > 0 && `, ${journey.overdue} overdue`}
          </span>
        </div>
      </div>
      <div className={s.journeyGrid}>
        <Tasks journey={journey} />
        <div className={s.side}>
          {leaving ? (
            <>
              {(journey.isSelf || journey.canManage) && <Survey journey={journey} />}
              {(journey.isSelf || journey.canManage) && <Handover journey={journey} />}
            </>
          ) : (
            <Buddy journey={journey} />
          )}
        </div>
      </div>
    </>
  );
}
