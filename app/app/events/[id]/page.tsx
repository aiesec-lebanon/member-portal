import { CalendarPlus, ChevronRight, CircleAlert, CircleCheck, Pencil, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass, ButtonLink } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { getEvent } from "@/lib/data/events";
import { KINDS, PARTS } from "@/lib/events/defaults";
import { MARK_UNTIL_DAYS } from "@/lib/events/rules";
import { initials } from "@/lib/format";

import m from "../../meetings/meetings.module.css";
import { first, toInt } from "../../people/shared";
import { addAttendeesAction, cancelEventAction, removeAttendeeAction, saveAttendeesAction } from "../actions";
import s from "../events.module.css";
import { when } from "../shared";
import { PeoplePicker } from "./PeoplePicker";

export const metadata: Metadata = { title: "Event" };

const partOptions = Object.entries(PARTS);
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

export default async function EventPage(props: PageProps<"/app/events/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  const e = /^[0-9a-f-]{36}$/i.test(id) ? await getEvent(actor, id) : null;
  if (!e) notFound();
  const params = await props.searchParams;
  const confirming = first(params.confirm) === "cancel" && e.canEdit;
  const added = toInt(first(params.added));
  const handled = e.attendees.filter((a) => a.handled);
  const notice = first(params.saved)
    ? "Changes saved."
    : first(params.removed)
      ? "Taken off the list."
      : added !== undefined
        ? added === 0
          ? "They were already on the list."
          : `Added ${people(added)}.`
        : null;

  return (
    <>
      <div className={m.detailHead}>
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/events">Events</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{KINDS[e.kind]}</span>
          </nav>
          <h1 className="t-title">{e.title}</h1>
          <p>
            {when(e.startsAt, e.endsAt, "long")} · {e.host}
          </p>
        </div>
        <div className={m.tools}>
          {!e.cancelledAt && (
            <a href={`/app/events/${e.id}/ics`} className={buttonClass({ variant: "secondary" })}>
              <CalendarPlus className="ic" aria-hidden />
              Add to calendar
            </a>
          )}
          {e.canEdit && (
            <ButtonLink href={`/app/events/${e.id}/edit`} variant="secondary">
              <Pencil className="ic" aria-hidden />
              Edit
            </ButtonLink>
          )}
          {e.canEdit && !confirming && (
            <ButtonLink href={`/app/events/${e.id}?confirm=cancel`} variant="ghost">
              <X className="ic" aria-hidden />
              Cancel event
            </ButtonLink>
          )}
        </div>
      </div>

      {e.cancelledAt && (
        <div className="alert alert-warning" role="status">
          <p>This event was cancelled.</p>
        </div>
      )}
      {confirming && (
        <div className="alert alert-warning" role="alert">
          <div className={m.form}>
            <p>
              <strong>Cancel {e.title}?</strong> Members see it as cancelled and nobody can be marked. You can&apos;t undo this.
            </p>
            <div className={m.tools}>
              <form action={cancelEventAction.bind(null, e.id)}>
                <button type="submit" className={buttonClass({ variant: "ink" })}>
                  Cancel event
                </button>
              </form>
              <Link href={`/app/events/${e.id}`} className={buttonClass({ variant: "ghost" })}>
                Keep it
              </Link>
            </div>
          </div>
        </div>
      )}
      {notice && (
        <div className="alert alert-info" role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>{notice}</p>
        </div>
      )}
      {first(params.add) === "none" && (
        <div className="alert alert-danger" role="alert">
          <CircleAlert className="ic" aria-hidden />
          <p>Tick at least one person, then add.</p>
        </div>
      )}

      <div className="split">
        <div className="stack">
          {e.about && (
            <section className="card" aria-labelledby="about">
              <div className="card-head">
                <h2 id="about">About</h2>
              </div>
              <div className={m.cardBody}>
                <p className={m.text}>{e.about}</p>
              </div>
            </section>
          )}
          {e.seesList && (
            <section className="card" aria-labelledby="took-part-title" id="took-part">
              <div className="card-head">
                <h2 id="took-part-title">Who took part</h2>
                <span className="t-sm t-muted">{e.took ? `${people(e.took)}` : "Nobody marked yet"}</span>
              </div>
              {e.attendees.length > 0 &&
                (handled.length > 0 ? (
                  <form action={saveAttendeesAction.bind(null, e.id)}>
                    <ul className={`${m.sheet} ${s.parts}`}>
                      {e.attendees.map((a) => (
                        <li key={a.personId}>
                          <Person name={a.fullName} committee={a.committee} />
                          {a.handled ? (
                            <label>
                              <span className="sr-only">How {a.fullName} took part</span>
                              <select name={`part_${a.personId}`} className={`select ${s.partSelect}`} defaultValue={a.part}>
                                {partOptions.map(([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : (
                            <span className="tag tag-neutral">{PARTS[a.part]}</span>
                          )}
                          {a.handled ? (
                            <button
                              type="submit"
                              formAction={removeAttendeeAction.bind(null, e.id, a.personId)}
                              className={buttonClass({ variant: "ghost", size: "sm", icon: true })}
                              aria-label={`Take ${a.fullName} off the list`}
                              title="Take off the list"
                            >
                              <X className="ic" aria-hidden />
                            </button>
                          ) : (
                            <span />
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className={m.sheetFoot}>
                      <span />
                      <button type="submit" className={buttonClass({ variant: "secondary" })}>
                        Save changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <ul className={m.sheet}>
                    {e.attendees.map((a) => (
                      <li key={a.personId}>
                        <Person name={a.fullName} committee={a.committee} />
                        <span className="tag tag-neutral">{PARTS[a.part]}</span>
                        <span />
                      </li>
                    ))}
                  </ul>
                ))}
              {e.markOpen && e.addable.length > 0 && (
                <form action={addAttendeesAction.bind(null, e.id)} className={s.addForm}>
                  <h3>Add who took part</h3>
                  <PeoplePicker people={e.addable} />
                  <div className={s.addRow}>
                    <div className="field">
                      <label htmlFor="part">Took part as</label>
                      <select id="part" name="part" className="select" defaultValue="ATTENDED">
                        {partOptions.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button type="submit" className={buttonClass({})}>
                      Add
                    </button>
                  </div>
                </form>
              )}
              {!e.canMark && !e.cancelledAt && e.took === 0 && <p className={`t-sm t-muted ${m.sheetFoot}`}>A president or MXP VP marks who took part.</p>}
              {e.canMark && !e.markOpen && !e.cancelledAt && (
                <p className={`t-sm t-muted ${m.sheetFoot}`}>You can mark who took part from the start until {MARK_UNTIL_DAYS} days after it ends.</p>
              )}
            </section>
          )}
        </div>
        <section className="card" aria-labelledby="details">
          <div className="card-head">
            <h2 id="details">Details</h2>
          </div>
          <div className={m.cardBody}>
            <dl className={m.facts}>
              {e.place && (
                <>
                  <dt>Where</dt>
                  <dd>{e.place}</dd>
                </>
              )}
              {e.link && !e.cancelledAt && (
                <>
                  <dt>Online</dt>
                  <dd>
                    <a href={e.link} target="_blank" rel="noopener noreferrer">
                      {e.link.replace(/^https:\/\//, "")}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </dd>
                </>
              )}
              <dt>Hosted by</dt>
              <dd>{e.host}</dd>
              {e.myPart && (
                <>
                  <dt>You</dt>
                  <dd>
                    <span className="tag tag-success">{PARTS[e.myPart]}</span>
                  </dd>
                </>
              )}
              {!e.seesList && e.took > 0 && (
                <>
                  <dt>Took part</dt>
                  <dd>{people(e.took)}</dd>
                </>
              )}
              {e.createdBy && (
                <>
                  <dt>Added by</dt>
                  <dd>{e.createdBy}</dd>
                </>
              )}
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}

function Person({ name, committee }: { name: string; committee: string | null }) {
  return (
    <span className={m.person}>
      <span className="avatar" aria-hidden="true">
        {initials(name)}
      </span>
      <span className={s.who}>
        <strong>{name}</strong>
        {committee && <span>{committee}</span>}
      </span>
    </span>
  );
}
