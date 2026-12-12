import { ChevronRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CopyButton } from "@/components/app/CopyButton";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { calendarLink } from "@/lib/data/calendar";

import { makeCalendarLinkAction, removeCalendarLinkAction } from "../actions";
import s from "../meetings.module.css";

export const metadata: Metadata = { title: "Calendar link" };

export default async function CalendarLinkPage() {
  const actor = await requireActor();
  if (actor.standing !== "current") notFound();
  const link = await calendarLink(actor);
  const webcal = link?.replace(/^https?:/, "webcal:");

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/meetings">Meetings</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Calendar link</span>
          </nav>
          <h1 className="t-title">Calendar link</h1>
          <p className="t-muted">Your meetings and away days in Google, Apple or Outlook Calendar. They update by themselves; Google can take up to a day.</p>
        </div>
      </div>

      <div className={`card card-pad ${s.form}`}>
        {link && webcal ? (
          <>
            <div className="field">
              <label htmlFor="calendar-link">Your link</label>
              <div className={s.linkRow}>
                <input id="calendar-link" className="input" readOnly value={link} />
                <CopyButton text={link} label="Copy your calendar link" copiedLabel="Calendar link copied" />
              </div>
            </div>
            <div className={s.tools}>
              <a href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noopener noreferrer" className={buttonClass({})}>
                <ExternalLink className="ic" aria-hidden />
                Add to Google Calendar
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <a href={webcal} className={buttonClass({ variant: "secondary" })}>
                Open in Apple or Outlook
              </a>
            </div>
            <p className="t-sm t-muted">
              Anyone with this link sees your meetings, online links included, so keep it to yourself. If it gets out, get a new one: the old one stops working.
            </p>
            <div className={s.tools}>
              <form action={makeCalendarLinkAction}>
                <button type="submit" className={buttonClass({ variant: "secondary" })}>
                  Get a new link
                </button>
              </form>
              <form action={removeCalendarLinkAction}>
                <button type="submit" className={buttonClass({ variant: "ghost" })}>
                  Turn off
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p>The link is yours alone. Add it to your calendar once and new meetings show up there.</p>
            <form action={makeCalendarLinkAction}>
              <button type="submit" className={buttonClass({})}>
                Get my link
              </button>
            </form>
          </>
        )}
      </div>
    </>
  );
}
