import { CalendarPlus, ChevronRight, CircleCheck, Copy, Pencil, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectField } from "@/components/app/forms";
import { buttonClass, ButtonLink } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { getMeeting } from "@/lib/data/meetings";
import { initials, TIME_ZONE } from "@/lib/format";
import { AUDIENCES, KINDS, MARKS, REASONS } from "@/lib/meetings/defaults";

import { first } from "../../people/shared";
import { addInviteAction, cancelMeetingAction, markAction, removeInviteAction } from "../actions";
import s from "../meetings.module.css";
import { MarkAllPresent } from "./MarkAllPresent";

export const metadata: Metadata = { title: "Meeting" };

const when = (start: Date, end: Date) => {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(start);
  const time = (d: Date) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }).format(d);
  return `${day}, ${time(start)} to ${time(end)}`;
};
const markTag = { PRESENT: "tag-success", LATE: "tag-warning", EXCUSED: "tag-neutral", ABSENT: "tag-danger" } as const;

export default async function MeetingPage(props: PageProps<"/app/meetings/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  const m = /^[0-9a-f-]{36}$/i.test(id) ? await getMeeting(actor, id) : null;
  if (!m) notFound();
  const params = await props.searchParams;
  const confirming = first(params.confirm) === "cancel" && m.canEdit;
  const expected = m.audience === "TEAM" ? `${m.team} team` : AUDIENCES[m.audience];
  const marked = m.invites.filter((i) => i.mark).length;
  const came = m.invites.filter((i) => i.mark === "PRESENT" || i.mark === "LATE").length;
  const laterInSeries = Boolean(m.series && m.series.number < m.series.of);

  return (
    <>
      <div className={s.detailHead}>
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={`/app/meetings?lc=${m.officeId}`}>Meetings</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{KINDS[m.kind]}</span>
          </nav>
          <h1 className="t-title">{m.title}</h1>
          <p>
            {when(m.startsAt, m.endsAt)} · {m.office}
          </p>
        </div>
        <div className={s.tools}>
          {!m.cancelledAt && (
            <a href={`/app/meetings/${m.id}/ics`} className={buttonClass({ variant: "secondary" })}>
              <CalendarPlus className="ic" aria-hidden />
              Add to calendar
            </a>
          )}
          {m.canEdit && (
            <ButtonLink href={`/app/meetings/${m.id}/edit`} variant="secondary">
              <Pencil className="ic" aria-hidden />
              Edit
            </ButtonLink>
          )}
          {m.canPlan && (
            <ButtonLink href={`/app/meetings/new?lc=${m.officeId}&from=${m.id}`} variant="ghost">
              <Copy className="ic" aria-hidden />
              Plan another like this
            </ButtonLink>
          )}
          {m.canEdit && !confirming && (
            <ButtonLink href={`/app/meetings/${m.id}?confirm=cancel`} variant="ghost">
              <X className="ic" aria-hidden />
              Cancel meeting
            </ButtonLink>
          )}
        </div>
      </div>

      {m.cancelledAt && (
        <div className="alert alert-warning" role="status">
          <p>This meeting was cancelled.</p>
        </div>
      )}
      {confirming && (
        <div className="alert alert-warning" role="alert">
          <div className={s.form}>
            <p>
              <strong>Cancel {m.title}?</strong> Everyone expected sees it as cancelled. You can&apos;t undo this.
            </p>
            <div className={s.tools}>
              <form action={cancelMeetingAction.bind(null, m.id, "ONE")}>
                <button type="submit" className={buttonClass({ variant: "ink" })}>
                  {laterInSeries ? "Cancel this one" : "Cancel meeting"}
                </button>
              </form>
              {laterInSeries && (
                <form action={cancelMeetingAction.bind(null, m.id, "LATER")}>
                  <button type="submit" className={buttonClass({ variant: "secondary" })}>
                    Cancel this and later ones
                  </button>
                </form>
              )}
              <Link href={`/app/meetings/${m.id}`} className={buttonClass({ variant: "ghost" })}>
                Keep it
              </Link>
            </div>
          </div>
        </div>
      )}
      {first(params.saved) && (
        <div className="alert alert-info" role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Attendance saved.</p>
        </div>
      )}

      <div className={m.seesAll ? s.detailGrid : undefined}>
        <section className="card" aria-labelledby="details">
          <div className="card-head">
            <h2 id="details">Details</h2>
          </div>
          <div className={s.cardBody}>
            <dl className={s.facts}>
              {m.place && (
                <>
                  <dt>Where</dt>
                  <dd>{m.place}</dd>
                </>
              )}
              {m.link && !m.cancelledAt && (
                <>
                  <dt>Online</dt>
                  <dd>
                    <a href={m.link} target="_blank" rel="noopener noreferrer">
                      {m.link.replace(/^https:\/\//, "")}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </dd>
                </>
              )}
              {m.series && (
                <>
                  <dt>Series</dt>
                  <dd>
                    Meeting {m.series.number} of {m.series.of}
                  </dd>
                </>
              )}
              <dt>Expected</dt>
              <dd>{expected}</dd>
              {m.myMark !== undefined && (
                <>
                  <dt>You</dt>
                  <dd>{m.myMark ? <span className={`tag ${markTag[m.myMark]}`}>{MARKS[m.myMark]}</span> : "Expected"}</dd>
                </>
              )}
              {m.createdBy && (
                <>
                  <dt>Planned by</dt>
                  <dd>{m.createdBy}</dd>
                </>
              )}
            </dl>
            {m.agenda && (
              <>
                <h3 className="t-sm t-muted">Agenda</h3>
                <p className={s.text}>{m.agenda}</p>
              </>
            )}
          </div>
        </section>

        {m.seesAll && (
          <section className="card" aria-labelledby="attendance">
            <div className="card-head">
              <h2 id="attendance">Attendance</h2>
              <span className="t-sm t-muted">{marked ? `${came} of ${m.invites.length} came` : `${m.invites.length} expected`}</span>
            </div>
            {m.canMark ? (
              <form action={markAction.bind(null, m.id)}>
                <ul className={s.sheet}>
                  {m.invites.map((i) => (
                    <li key={i.personId}>
                      <span className={s.person}>
                        <span className="avatar" aria-hidden="true">
                          {initials(i.fullName)}
                        </span>
                        <strong>{i.fullName}</strong>
                        {i.away && <span className="tag tag-neutral">Away: {REASONS[i.away].toLowerCase()}</span>}
                      </span>
                      <fieldset className={s.marks} data-person>
                        <legend className="sr-only">{i.fullName}</legend>
                        {Object.entries(MARKS).map(([value, label]) => (
                          <label key={value}>
                            <input type="radio" name={`mark_${i.personId}`} value={value} defaultChecked={i.mark === value} />
                            <span>{label}</span>
                          </label>
                        ))}
                      </fieldset>
                      {!i.mark && m.canEdit ? (
                        <button
                          type="submit"
                          formAction={removeInviteAction.bind(null, m.id, i.personId)}
                          className={buttonClass({ variant: "ghost", size: "sm", icon: true })}
                          aria-label={`Not expected: ${i.fullName}${laterInSeries ? ", here and at later meetings" : ""}`}
                          title={laterInSeries ? "Not expected here or at later meetings" : "Not expected"}
                        >
                          <X className="ic" aria-hidden />
                        </button>
                      ) : (
                        <span />
                      )}
                    </li>
                  ))}
                </ul>
                <div className={s.sheetFoot}>
                  <MarkAllPresent />
                  <button type="submit" className={buttonClass({})}>
                    Save attendance
                  </button>
                </div>
              </form>
            ) : (
              <>
                <ul className={s.sheet}>
                  {m.invites.map((i) => (
                    <li key={i.personId}>
                      <span className={s.person}>
                        <span className="avatar" aria-hidden="true">
                          {initials(i.fullName)}
                        </span>
                        <strong>{i.fullName}</strong>
                      </span>
                      {i.mark ? <span className={`tag ${markTag[i.mark]}`}>{MARKS[i.mark]}</span> : <span className="t-sm t-muted">Not marked</span>}
                      <span />
                    </li>
                  ))}
                </ul>
                {!m.cancelledAt && m.canEdit && (
                  <p className={`t-sm t-muted ${s.sheetFoot}`}>You can take attendance from an hour before it starts until two weeks after.</p>
                )}
              </>
            )}
            {m.canEdit && m.addable.length > 0 && (
              <form action={addInviteAction.bind(null, m.id)} className={s.addForm}>
                <SelectField
                  name="personId"
                  label={laterInSeries ? "Add to this and later meetings" : "Add someone"}
                  value=""
                  options={[{ value: "", label: "Pick a member" }, ...m.addable.map((p) => ({ value: String(p.id), label: p.fullName }))]}
                />
                <button type="submit" className={buttonClass({ variant: "secondary" })}>
                  Add
                </button>
              </form>
            )}
          </section>
        )}
      </div>
    </>
  );
}
