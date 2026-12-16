import { CalendarPlus, Video } from "lucide-react";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import type { nextMeeting } from "@/lib/data/meetings";
import { officeLabel, TIME_ZONE } from "@/lib/format";

import s from "./meetings/meetings.module.css";

const part = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: TIME_ZONE }).format(date);
const time = (date: Date) => part(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function NextMeeting({ meeting, toConfirm, toSet }: { meeting: Awaited<ReturnType<typeof nextMeeting>>; toConfirm: number; toSet: number }) {
  if (!meeting && toConfirm === 0 && toSet === 0) return null;
  return (
    <section className={`card max-w-3xl ${s.homeCard}`} aria-labelledby="next-meeting">
      <div className="card-head">
        <h2 id="next-meeting">{meeting ? "Next meeting" : "Your team's hours"}</h2>
        {meeting && (
          <Link href="/app/meetings" className="t-sm">
            All meetings
          </Link>
        )}
      </div>
      {meeting && (
        <div className={s.homeBody}>
          <span className={s.date} aria-hidden="true">
            <strong>{part(meeting.startsAt, { day: "numeric" })}</strong>
            <span>{part(meeting.startsAt, { month: "short" })}</span>
          </span>
          <div className={s.what}>
            <Link href={`/app/meetings/${meeting.id}`}>{meeting.title}</Link>
            <span className={s.meta}>
              <span>
                {part(meeting.startsAt, { weekday: "long", day: "numeric", month: "long" })}, {time(meeting.startsAt)} to {time(meeting.endsAt)}
              </span>
              <span>{meeting.place ?? officeLabel(meeting.office)}</span>
            </span>
          </div>
          <div className={s.tools}>
            {meeting.link && (
              <a href={meeting.link} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary", size: "sm" })}>
                <Video className="ic" aria-hidden />
                Join<span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <a href={`/app/meetings/${meeting.id}/ics`} className={buttonClass({ variant: "ghost", size: "sm" })}>
              <CalendarPlus className="ic" aria-hidden />
              Add to calendar
            </a>
          </div>
        </div>
      )}
      {toSet > 0 && (
        <p className={s.homeFoot}>
          <Link href="/app/hours/tasks">
            Set hours for delivered tasks ({toSet} waiting)
          </Link>
        </p>
      )}
      {toConfirm > 0 && (
        <p className={s.homeFoot}>
          <Link href="/app/hours#confirm">
            Confirm logged hours ({toConfirm} waiting)
          </Link>
        </p>
      )}
    </section>
  );
}
