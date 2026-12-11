import { CalendarCheck, Clock, Hourglass, Sigma, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { hoursToConfirm, myHours } from "@/lib/data/hours";
import { beirutDay, dayMonth, dayMonthUtc } from "@/lib/format";
import { CATEGORIES, MARKS } from "@/lib/meetings/defaults";

import { confirmHoursAction, declineHoursAction, deleteHoursAction, logHoursAction } from "../meetings/actions";
import s from "../meetings/meetings.module.css";

export const metadata: Metadata = { title: "Hours" };

const h = (hours: number) => `${hours.toLocaleString("en-GB", { maximumFractionDigits: 1 })} h`;
const STATUS = { PENDING: ["Waiting", "tag-neutral"], CONFIRMED: ["Confirmed", "tag-success"], DECLINED: ["Declined", "tag-danger"] } as const;

export default async function HoursPage() {
  const actor = await requireActor();
  const [mine, toConfirm] = await Promise.all([myHours(actor), hoursToConfirm(actor)]);
  if (!mine) return null;
  const now = new Date();
  const today = beirutDay(now).toISOString().slice(0, 10);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Hours</h1>
          <p className="t-muted">Term {mine.term}. Meetings you attend count on their own; log the rest of your work for your leader to confirm.</p>
        </div>
      </div>

      <div className={s.stats}>
        <div className="card stat-card">
          <span className="label">
            <Sigma className="ic" aria-hidden />
            This term
          </span>
          <span className="value">{h(mine.total)}</span>
        </div>
        <div className="card stat-card">
          <span className="label">
            <CalendarCheck className="ic" aria-hidden />
            In meetings
          </span>
          <span className="value">{h(mine.fromMeetings)}</span>
          {mine.rate !== null && <span className="foot">{mine.rate}% attendance</span>}
        </div>
        <div className="card stat-card">
          <span className="label">
            <Clock className="ic" aria-hidden />
            Logged and confirmed
          </span>
          <span className="value">{h(mine.confirmed)}</span>
        </div>
        <div className="card stat-card">
          <span className="label">
            <Hourglass className="ic" aria-hidden />
            Waiting
          </span>
          <span className="value">{h(mine.pending)}</span>
        </div>
      </div>

      <div className={s.hoursGrid}>
        <div className={s.side}>
          {toConfirm.length > 0 && (
            <section className="card" aria-labelledby="confirm">
              <div className="card-head">
                <h2 id="confirm">To confirm</h2>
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
                      <form action={confirmHoursAction.bind(null, l.id)}>
                        <button type="submit" className={buttonClass({ size: "sm" })} aria-label={`Confirm ${h(l.hours)} for ${l.fullName}`}>
                          Confirm
                        </button>
                      </form>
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
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card" aria-labelledby="log">
            <div className="card-head">
              <h2 id="log">Log hours</h2>
            </div>
            <ActionForm action={logHoursAction} className={s.cardBody}>
              <div className={s.row2}>
                <TextField name="workedOn" label="Day" type="date" required value={today} />
                <TextField name="hours" label="Hours" type="number" inputMode="decimal" step="0.5" min="0.5" required value="1" />
              </div>
              <TextField name="what" label="What you did" max={300} required value="" />
              <SelectField name="category" label="Kind of work" value="PROJECT" options={Object.entries(CATEGORIES).map(([value, label]) => ({ value, label }))} />
              <div>
                <SaveButton>Log hours</SaveButton>
              </div>
            </ActionForm>
          </section>
        </div>

        <div className={s.side}>
          <section className="card" aria-labelledby="logged">
            <div className="card-head">
              <h2 id="logged">Logged</h2>
            </div>
            {mine.logs.length === 0 ? (
              <p className={s.empty}>Nothing logged this term.</p>
            ) : (
              <ul className={s.entries}>
                {mine.logs.map((l) => (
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
                    {l.status === "PENDING" ? (
                      <form action={deleteHoursAction.bind(null, l.id)} className={s.decide}>
                        <span className="tag tag-neutral">Waiting</span>
                        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Delete: ${l.what}`} title="Delete">
                          <Trash2 className="ic" aria-hidden />
                        </button>
                      </form>
                    ) : (
                      <span className={`tag ${STATUS[l.status][1]}`}>{STATUS[l.status][0]}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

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
                    {m.mark ? <span className={`tag ${m.mark === "ABSENT" ? "tag-danger" : m.mark === "EXCUSED" ? "tag-neutral" : m.mark === "LATE" ? "tag-warning" : "tag-success"}`}>{MARKS[m.mark]}</span> : <span className="t-sm t-muted">{m.startsAt > now ? "Coming up" : "Not marked"}</span>}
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
