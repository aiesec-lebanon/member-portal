import { CalendarPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { ButtonLink } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { eventOffices, listEvents } from "@/lib/data/events";
import { KINDS, PARTS } from "@/lib/events/defaults";

import s from "../meetings/meetings.module.css";
import { first, toInt } from "../people/shared";
import ev from "./events.module.css";
import { dayNumber, monthShort, when } from "./shared";

export const metadata: Metadata = { title: "Events" };

function href(lc: number | undefined, past: boolean) {
  const params = new URLSearchParams([...(lc ? [["lc", String(lc)]] : []), ...(past ? [["show", "past"]] : [])]);
  return params.size ? `/app/events?${params}` : "/app/events";
}

export default async function EventsPage(props: PageProps<"/app/events">) {
  const actor = await requireActor();
  if (actor.standing !== "current") notFound();
  const params = await props.searchParams;
  const offices = await eventOffices(actor);
  const office = offices.find((o) => o.id === toInt(first(params.lc)));
  const past = first(params.show) === "past";
  const events = await listEvents(actor, { past, officeId: office?.id });
  const hosts = offices.filter((o) => o.creates);
  const newHref = hosts.some((h) => h.id === office?.id) ? `/app/events/new?lc=${office!.id}` : "/app/events/new";

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Events</h1>
        <div className={s.headActions}>
          {offices.length > 2 && (
            <SelectNav
              label="Committee"
              value={href(office?.id, past)}
              options={[{ href: href(undefined, past), label: "All committees" }, ...offices.map((o) => ({ href: href(o.id, past), label: o.label }))]}
            />
          )}
          {hosts.length > 0 && (
            <ButtonLink href={newHref}>
              <CalendarPlus className="ic" aria-hidden />
              New event
            </ButtonLink>
          )}
        </div>
      </div>

      <section className="card" aria-label={past ? "Past events" : "Upcoming events"}>
        <div className={`card-head ${s.tabs}`}>
          <nav className="pill-nav" aria-label="When">
            <Link href={href(office?.id, false)} aria-current={past ? undefined : "page"}>
              Upcoming
            </Link>
            <Link href={href(office?.id, true)} aria-current={past ? "page" : undefined}>
              Past
            </Link>
          </nav>
        </div>
        {events.length === 0 ? (
          <p className={s.empty}>
            {past ? "No past events." : hosts.length > 0 ? "Nothing planned. Add the next event so members can put it in their calendar." : "No events planned yet."}
          </p>
        ) : (
          <ul className={`${s.list} ${ev.rows}`}>
            {events.map((e) => (
              <li key={e.id} className={e.cancelledAt ? s.cancelled : undefined}>
                <span className={s.date} aria-hidden="true">
                  <strong>{dayNumber(e.startsAt)}</strong>
                  <span>{monthShort(e.startsAt)}</span>
                </span>
                <div className={s.what}>
                  <Link href={`/app/events/${e.id}`}>{e.title}</Link>
                  <span className={s.meta}>
                    {KINDS[e.kind]}, {e.host}
                  </span>
                </div>
                <span className={ev.cell}>{when(e.startsAt, e.endsAt)}</span>
                <span className={ev.cell}>{e.place}</span>
                {e.cancelledAt ? (
                  <span className="tag tag-warning">Cancelled</span>
                ) : e.mine ? (
                  <span className="tag tag-success">{PARTS[e.mine]}</span>
                ) : past ? (
                  <span className={s.count}>{e.took ? `${e.took} took part` : "Nobody marked yet"}</span>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
