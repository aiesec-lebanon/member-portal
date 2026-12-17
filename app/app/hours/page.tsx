import { CalendarCheck, Hourglass, ListChecks, Sigma, SquareArrowOutUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { taskUrl } from "@/lib/clickup/rules";
import { myClickUp, tasksForHours } from "@/lib/data/clickup";
import { hoursToConfirm, myHours } from "@/lib/data/hours";
import { dayMonth, dayMonthUtc } from "@/lib/format";
import { CATEGORIES, MARKS } from "@/lib/meetings/defaults";

import { confirmHoursAction, declineHoursAction } from "../meetings/actions";
import s from "../meetings/meetings.module.css";

export const metadata: Metadata = { title: "Hours" };

const n2 = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
const h = (hours: number) => `${n2(hours)} h`;
const tasks = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;
const STATUS = { PENDING: ["Waiting", "tag-neutral"], CONFIRMED: ["Confirmed", "tag-success"], DECLINED: ["Declined", "tag-danger"] } as const;

function TaskLink({ id, name }: { id: string; name: string }) {
  return (
    <a href={taskUrl(id)} target="_blank" rel="noopener noreferrer" className={s.taskLink}>
      <strong>{name}</strong>
      <SquareArrowOutUpRight className="ic" aria-hidden />
      <span className="sr-only"> (opens ClickUp)</span>
    </a>
  );
}

export default async function HoursPage() {
  const actor = await requireActor();
  const [mine, toConfirm, clickup, team] = await Promise.all([myHours(actor), hoursToConfirm(actor), myClickUp(actor), tasksForHours(actor)]);
  if (!mine) return null;
  const now = new Date();
  const fromTasks = mine.logs.filter((l) => l.taskId !== null);
  const logged = mine.logs.filter((l) => l.taskId === null);
  const delivered = [...fromTasks.map((l) => ({ id: l.taskId!, name: l.what, on: l.workedOn, hours: l.hours })), ...clickup.waiting.map((w) => ({ id: w.id, name: w.name, on: w.doneOn, hours: null }))].sort(
    (a, b) => b.on.getTime() - a.on.getTime(),
  );
  const teamMissing = team.missing.filter((t) => t.doneOn !== null).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Hours</h1>
          <p className="t-muted">Term {mine.term}. Meetings you attend{clickup.connected && " and ClickUp tasks you deliver"} count on their own.</p>
        </div>
      </div>

      <div className={s.stats}>
        <div className={`card stat-card ${s.total}`}>
          <span className="label">
            <Sigma className="ic" aria-hidden />
            This term
          </span>
          <span className="value">{n2(mine.total)}<small> hours</small></span>
          {mine.logged > 0 && <span className="foot">Includes {h(mine.logged)} logged before ClickUp</span>}
        </div>
        <div className="card stat-card">
          <span className="label">
            <CalendarCheck className="ic" aria-hidden />
            In meetings
          </span>
          <span className="value">{n2(mine.fromMeetings)}<small> hours</small></span>
          {mine.rate !== null && <span className="foot">{mine.rate}% attendance</span>}
        </div>
        <div className="card stat-card">
          <span className="label">
            <ListChecks className="ic" aria-hidden />
            From tasks
          </span>
          <span className="value">{n2(mine.fromTasks)}<small> hours</small></span>
          {fromTasks.length > 0 && <span className="foot">{tasks(fromTasks.length)} with hours</span>}
        </div>
        <div className="card stat-card">
          <span className="label">
            <Hourglass className="ic" aria-hidden />
            Waiting for hours
          </span>
          <span className="value">{clickup.waiting.length}<small> {clickup.waiting.length === 1 ? "task" : "tasks"}</small></span>
          {mine.pending > 0 && <span className="foot">and {h(mine.pending)} logged</span>}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {team.missing.length + team.set.length > 0 && (
            <section className="card" aria-labelledby="team">
              <div className="card-head">
                <h2 id="team">Your team&apos;s tasks</h2>
              </div>
              <div className={s.teamBody}>
                <p>{teamMissing === 0 ? "Every delivered task has its hours." : `${tasks(teamMissing)} delivered and waiting for you to set hours.`}</p>
                <ButtonLink href="/app/hours/tasks" variant={teamMissing === 0 ? "secondary" : "primary"} size="sm">
                  Set hours
                </ButtonLink>
              </div>
            </section>
          )}

          {toConfirm.length > 0 && (
            <section className="card" aria-labelledby="confirm">
              <div className="card-head">
                <h2 id="confirm">Logged hours to confirm</h2>
                <span className="t-sm t-muted">{toConfirm.length}</span>
              </div>
              <ul className={s.entries}>
                {toConfirm.map((l) => (
                  <li key={l.id}>
                    <div>
                      <strong>
                        {l.fullName}, {h(l.hours)}
                      </strong>
                      <span>
                        {dayMonthUtc(l.workedOn)} · {CATEGORIES[l.category]} · {l.what}
                      </span>
                    </div>
                    <div className={s.decide}>
                      <details>
                        <summary className={buttonClass({ variant: "ghost", size: "sm" })}>Decline</summary>
                        <form action={declineHoursAction.bind(null, l.id)} className={s.decide}>
                          <label className="sr-only" htmlFor={`note-${l.id}`}>
                            Why, for {l.fullName}
                          </label>
                          <input id={`note-${l.id}`} name="note" className="input" maxLength={300} placeholder="Why (optional)" />
                          <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                            Decline
                          </button>
                        </form>
                      </details>
                      <form action={confirmHoursAction.bind(null, l.id)}>
                        <button type="submit" className={buttonClass({ size: "sm" })} aria-label={`Confirm ${h(l.hours)} for ${l.fullName}`}>
                          Confirm
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {clickup.connected && (
            <section className="card" aria-labelledby="tasks">
              <div className="card-head">
                <h2 id="tasks">Delivered tasks</h2>
              </div>
              {!clickup.linked ? (
                <p className={s.empty}>
                  Your ClickUp tasks show here once the portal finds your ClickUp account. It matches the email on your profile
                  {clickup.email && (
                    <>
                      {" "}
                      (<strong>{clickup.email}</strong>)
                    </>
                  )}
                  , so use the same email in ClickUp, or ask an admin to link you. <Link href="/app/profile/details">Your details</Link>
                </p>
              ) : delivered.length === 0 ? (
                <p className={s.empty}>No delivered tasks yet this term.</p>
              ) : (
                <ul className={s.entries}>
                  {delivered.map((t) => (
                    <li key={t.id}>
                      <div>
                        <TaskLink id={t.id} name={t.name} />
                        <span>Delivered {dayMonthUtc(t.on)}</span>
                      </div>
                      {t.hours === null ? <span className="tag tag-neutral">Waiting for hours</span> : <span className="tag tag-success">{h(t.hours)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <div className="stack">
          {logged.length > 0 && (
            <section className="card" aria-labelledby="logged">
              <div className="card-head">
                <h2 id="logged">Logged before ClickUp</h2>
              </div>
              <ul className={s.entries}>
                {logged.map((l) => (
                  <li key={l.id}>
                    <div>
                      <strong>
                        {h(l.hours)}, {l.what}
                      </strong>
                      <span>
                        {dayMonthUtc(l.workedOn)} · {CATEGORIES[l.category]}
                        {l.decidedBy && ` · ${STATUS[l.status][0]} by ${l.decidedBy}`}
                        {l.note && `: ${l.note}`}
                      </span>
                    </div>
                    <span className={`tag ${STATUS[l.status][1]}`}>{STATUS[l.status][0]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card" aria-labelledby="meetings">
            <div className="card-head">
              <h2 id="meetings">Meetings</h2>
              <Link href="/app/meetings?show=past" className="t-sm">
                All past meetings
              </Link>
            </div>
            {mine.meetings.length === 0 ? (
              <p className={s.empty}>No meetings yet this term.</p>
            ) : (
              <ul className={s.entries}>
                {mine.meetings.map((m) => (
                  <li key={m.id}>
                    <div>
                      <Link href={`/app/meetings/${m.id}`}>
                        <strong>{m.title}</strong>
                      </Link>
                      <span>
                        {dayMonth(m.startsAt)}
                        {m.hours > 0 && ` · ${h(m.hours)}`}
                      </span>
                    </div>
                    {m.mark ? (
                      <span className={`tag ${m.mark === "ABSENT" ? "tag-danger" : m.mark === "EXCUSED" ? "tag-neutral" : m.mark === "LATE" ? "tag-warning" : "tag-success"}`}>{MARKS[m.mark]}</span>
                    ) : (
                      <span className="t-sm t-muted">{m.startsAt > now ? "Coming up" : "Not marked"}</span>
                    )}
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
