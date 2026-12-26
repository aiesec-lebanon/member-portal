import { CalendarPlus, CalendarSync, Plane } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { ButtonLink } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { awaySoon, listMeetings, meetingOffices } from "@/lib/data/meetings";
import { dayMonthUtc, TIME_ZONE } from "@/lib/format";
import { MARKS, REASONS } from "@/lib/meetings/defaults";

import { first, toInt } from "../people/shared";
import s from "./meetings.module.css";

export const metadata: Metadata = { title: "Meetings" };

const part = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: TIME_ZONE }).format(date);
const time = (date: Date) => part(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function href(lc: number | undefined, past: boolean) {
  const params = new URLSearchParams([...(lc ? [["lc", String(lc)]] : []), ...(past ? [["show", "past"]] : [])]);
  return params.size ? `/app/meetings?${params}` : "/app/meetings";
}

export default async function MeetingsPage(props: PageProps<"/app/meetings">) {
  const actor = await requireActor();
  const offices = await meetingOffices(actor);
  if (offices.length === 0) notFound();
  const params = await props.searchParams;
  const lc = toInt(first(params.lc));
  const office = offices.find((o) => o.id === lc) ?? offices[0];
  const past = first(params.show) === "past";
  const [meetings, away] = await Promise.all([listMeetings(actor, office.id, past), awaySoon(actor, office.id)]);
  const seesAll = office.runs || office.oversees;
  const pick = offices.length > 1 ? office.id : undefined;

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Meetings</h1>
        <div className={s.headActions}>
          {offices.length > 1 && <SelectNav label="Committee" value={href(office.id, past)} options={offices.map((o) => ({ href: href(o.id, past), label: o.label }))} />}
          {actor.standing === "current" && (
            <>
              <ButtonLink href="/app/meetings/calendar" variant="secondary">
                <CalendarSync className="ic" aria-hidden />
                Calendar link
              </ButtonLink>
              <ButtonLink href="/app/away" variant="secondary">
                <Plane className="ic" aria-hidden />
                Away days
              </ButtonLink>
            </>
          )}
          {office.runs && (
            <ButtonLink href={`/app/meetings/new?lc=${office.id}`}>
              <CalendarPlus className="ic" aria-hidden />
              New meeting
            </ButtonLink>
          )}
        </div>
      </div>

      <div className={seesAll ? "split" : undefined}>
        <div className="stack">
          <section className="card" aria-label={past ? "Past meetings" : "Upcoming meetings"}>
            <div className={`card-head ${s.tabs}`}>
              <nav className="pill-nav" aria-label="When">
                <Link href={href(pick, false)} aria-current={past ? undefined : "page"}>
                  Upcoming
                </Link>
                <Link href={href(pick, true)} aria-current={past ? "page" : undefined}>
                  Past
                </Link>
              </nav>
            </div>
            {meetings.length === 0 ? (
              <p className={s.empty}>{past ? "No past meetings." : office.runs ? "Nothing planned. Plan the next meeting so people can add it to their calendar." : "Nothing planned for you yet."}</p>
            ) : (
              <ul className={s.list}>
                {meetings.map((m) => (
                  <li key={m.id} className={m.cancelledAt ? s.cancelled : undefined}>
                    <span className={s.date} aria-hidden="true">
                      <strong>{part(m.startsAt, { day: "numeric" })}</strong>
                      <span>{part(m.startsAt, { month: "short" })}</span>
                    </span>
                    <div className={s.what}>
                      <Link href={`/app/meetings/${m.id}`}>{m.title}</Link>
                      <span className={s.meta}>
                        <span>
                          {part(m.startsAt, { weekday: "short", day: "numeric", month: "short" })}, {time(m.startsAt)} to {time(m.endsAt)}
                        </span>
                        {m.place && <span>{m.place}</span>}
                        {m.audience === "TEAM" && <span className="tag tag-neutral">{m.team} team</span>}
                        {m.audience === "LEADERS" && <span className="tag tag-neutral">Leaders</span>}
                      </span>
                    </div>
                    {m.cancelledAt ? (
                      <span className="tag tag-warning">Cancelled</span>
                    ) : past && seesAll ? (
                      <span className={s.count}>{m.marked ? `${m.present} of ${m.expected} came` : "Attendance not taken"}</span>
                    ) : past && m.mine && m.mine !== "expected" ? (
                      <span className={`tag ${m.mine === "ABSENT" ? "tag-danger" : m.mine === "PRESENT" ? "tag-success" : "tag-neutral"}`}>{MARKS[m.mine]}</span>
                    ) : seesAll ? (
                      <span className={s.count}>{m.expected} expected</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {seesAll && (
          <aside className="stack">
            <section className="card" aria-labelledby="away">
              <div className="card-head">
                <h2 id="away">Away in the next 30 days</h2>
              </div>
              <div className={s.cardBody}>
                {away.length === 0 ? (
                  <p className="t-muted">No one has said they&apos;re away.</p>
                ) : (
                  <ul className={s.away}>
                    {away.map((a) => (
                      <li key={a.id}>
                        <strong>{a.fullName}</strong>
                        <span>
                          {REASONS[a.reason]}, {dayMonthUtc(a.startsOn)} to {dayMonthUtc(a.endsOn)}
                          {a.note && `. ${a.note}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
