import Link from "next/link";

import type { homeEvents } from "@/lib/data/events";

import { dayNumber, monthShort, when } from "./events/shared";
import s from "./meetings/meetings.module.css";

export function UpcomingEvents({ events: { next, toMark } }: { events: Awaited<ReturnType<typeof homeEvents>> }) {
  if (next.length === 0 && toMark === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="upcoming-events">
      <div className="card-head">
        <h2 id="upcoming-events">{next.length ? "Upcoming events" : "Events"}</h2>
        <Link href="/app/events" className="t-sm">
          All events
        </Link>
      </div>
      {next.length > 0 && (
        <ul className={s.list}>
          {next.map((e) => (
            <li key={e.id}>
              <span className={s.date} aria-hidden="true">
                <strong>{dayNumber(e.startsAt)}</strong>
                <span>{monthShort(e.startsAt)}</span>
              </span>
              <div className={s.what}>
                <Link href={`/app/events/${e.id}`}>{e.title}</Link>
                <span className={s.meta}>
                  <span>{when(e.startsAt, e.endsAt)}</span>
                  <span>{e.place ?? e.host}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {toMark > 0 && (
        <p className={s.homeFoot}>
          <Link href="/app/events?show=past">Mark who took part ({toMark === 1 ? "1 event" : `${toMark} events`} waiting)</Link>
        </p>
      )}
    </section>
  );
}
