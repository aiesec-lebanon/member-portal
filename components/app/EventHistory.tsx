import { Ticket } from "lucide-react";
import Link from "next/link";

import type { eventsOf } from "@/lib/data/events";
import { PARTS } from "@/lib/events/defaults";
import { byTerm } from "@/lib/events/rules";
import { dayRange } from "@/lib/format";

export type JourneyEvent = Awaited<ReturnType<typeof eventsOf>>[number];

// Events someone took part in, by term, in the same shape as their role history.
export function EventHistory({ events, self }: { events: JourneyEvent[]; self: boolean }) {
  if (events.length === 0 && !self) return null;
  return (
    <section className="card" aria-labelledby="events">
      <div className="card-head">
        <h2 id="events">Events</h2>
        {events.length > 0 && <span className="t-sm t-muted">{events.length === 1 ? "1 event" : `${events.length} events`}</span>}
      </div>
      {events.length === 0 ? (
        <p className="card-pad t-muted">Events you take part in show here once a leader marks who took part.</p>
      ) : (
        <ol className="terms">
          {byTerm(events).map(({ term, events }) => (
            <li key={term} className="term">
              <div className="yr">{term}</div>
              <ul className="roles">
                {events.map((e) => (
                  <li key={e.id} className="role">
                    <span className="lvl">
                      <Ticket className="ic" aria-hidden />
                    </span>
                    <div>
                      <strong>{e.open ? <Link href={`/app/events/${e.id}`}>{e.title}</Link> : e.title}</strong>
                      <p>{[PARTS[e.part], e.host, dayRange(e.startsAt, e.endsAt)].join(", ")}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
