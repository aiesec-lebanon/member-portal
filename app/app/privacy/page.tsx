import { Clock, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { getPublicContent } from "@/lib/data/content";
import { myOpenRequests } from "@/lib/data/privacy";
import { shortDate } from "@/lib/format";
import { replyBy } from "@/lib/privacy";
import { cn } from "@/lib/utils";

import { requestErasureAction } from "./actions";
import styles from "./your-data.module.css";

export const metadata: Metadata = { title: "Your data" };

export default async function YourDataPage(props: PageProps<"/app/privacy">) {
  const actor = await requireActor();
  const [open, { text }, params] = await Promise.all([myOpenRequests(actor), getPublicContent(), props.searchParams]);
  const erasure = open.find((r) => r.kind === "ERASURE");
  const confirming = params.confirm === "erase" && !erasure;
  const email = text["site.contactEmail"];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Your data</h1>
        </div>
      </div>

      <div className="split">
        <section className={cn("card", styles.section)} aria-labelledby="held-title">
          <h2 id="held-title" className="t-h3">
            What the portal holds
          </h2>
          <dl className={styles.held}>
            <dt>Name and EXPA ID</dt>
            <dd>From EXPA.</dd>
            <dt>Roles</dt>
            <dd>Committees, teams and dates, from EXPA.</dd>
            <dt>Your details</dt>
            <dd>
              Phone, email, studies and birthday, from EXPA or you. <Link href="/app/profile/details">Edit</Link>
            </dd>
            <dt>Emergency contact</dt>
            <dd>If you add one.</dd>
            <dt>Checklists</dt>
            <dd>Your first weeks and your last, with your exit survey answers.</dd>
            <dt>Handovers</dt>
            <dd>
              What you wrote for the next person in each role. <Link href="/app/handover">Edit</Link>
            </dd>
            <dt>Meetings</dt>
            <dd>The meetings you were expected at and whether you came.</dd>
            <dt>Events</dt>
            <dd>
              The events you took part in and how. <Link href="/app/profile">Open</Link>
            </dd>
            <dt>Hours</dt>
            <dd>
              Your ClickUp tasks and their hours, hours you logged before, and who set or confirmed them. <Link href="/app/hours">Open</Link>
            </dd>
            <dt>Away days</dt>
            <dd>
              Dates you said you&apos;d be away, with the reason. <Link href="/app/away">Edit</Link>
            </dd>
            <dt>Calendar link</dt>
            <dd>
              Whether you made one, and when. <Link href="/app/meetings/calendar">Open</Link>
            </dd>
            <dt>Recognition</dt>
            <dd>
              Recognition you gave and got. <Link href="/app/recognition">Open</Link>
            </dd>
            <dt>Membership letters</dt>
            <dd>
              Letters you printed and their references. <Link href="/app/letter">Open</Link>
            </dd>
            <dt>Check-ins</dt>
            <dd>Notes your member experience team kept after talking with you. They&apos;re in your download.</dd>
            <dt>Pulse checks</dt>
            <dd>Your answers. They&apos;re in your download.</dd>
            <dt>Goals and reviews</dt>
            <dd>
              Your goals for each term, and both parts of your reviews. <Link href="/app/growth">Open</Link>
            </dd>
            <dt>Learning</dt>
            <dd>
              Conferences, courses and workshops you added. <Link href="/app/growth?tab=learning">Open</Link>
            </dd>
            <dt>Next-term plans</dt>
            <dd>
              What you said you&apos;d like to do next term. <Link href="/app/growth?tab=next">Edit</Link>
            </dd>
            <dt>Policies</dt>
            <dd>
              Which policies you accepted, and when. <Link href="/app/policies">Open</Link>
            </dd>
            <dt>Concerns</dt>
            <dd>
              Concerns you sent with your name, as you wrote them. <Link href="/app/concerns">Open</Link>
            </dd>
            <dt>Problems you reported</dt>
            <dd>
              What you wrote, your screenshot and your browser. <Link href="/app/bugs">Open</Link>
            </dd>
            <dt>ClickUp</dt>
            <dd>The email and name your ClickUp account uses, so your tasks reach you.</dd>
            <dt>Portal use</dt>
            <dd>Which parts of the portal you opened each day, and which page tours you&apos;ve seen. Admins see totals only. It&apos;s in your download.</dd>
            <dt>Sign-ins</dt>
            <dd>When you signed in.</dd>
            <dt>Security log</dt>
            <dd>What you did here, as codes.</dd>
          </dl>
        </section>

        <div className="stack">
        <section className={cn("card", styles.section)} aria-labelledby="copy-title">
          <h2 id="copy-title" className="t-h3">
            Download a copy
          </h2>
          <div className={styles.actions}>
            <a href="/app/privacy/export" download className={buttonClass({ variant: "secondary" })}>
              <Download className="ic" aria-hidden /> Download my data
            </a>
          </div>
        </section>

        <section className={cn("card", styles.section)} id="erase" aria-labelledby="erase-title">
          <h2 id="erase-title" className="t-h3">
            Delete my data
          </h2>
          <p>
            We delete your details, sign-ins, checklists, exit survey answers, attendance, events you took part in, hours, away days, recognition, letters, check-in notes, pulse answers, goals, reviews, learning,
            next-term plans, policy acceptances, your calendar link, problems you reported, your portal use and your ClickUp link, and sign you out. Your name, past roles and handovers stay in AIESEC in Lebanon&apos;s history. What you did for others,
            such as reviews you wrote, meetings or events you planned, who you marked at events, or hours you set or confirmed, stays without your name, as do concerns you sent. Cases that involve you stay, for the
            safety of others.
          </p>
          {erasure ? (
            <div className={cn("alert alert-info", styles.confirm)} role="status">
              <Clock className="ic" aria-hidden />
              <p>
                You asked on {shortDate(erasure.createdAt)}. The data protection officer will reply by {shortDate(replyBy(erasure.createdAt))}.
              </p>
            </div>
          ) : confirming ? (
            <div className={cn("alert alert-warning", styles.confirm)} role="alert">
              <p>
                <strong>Ask for your data to be deleted?</strong> You can keep using the portal until the request is done.
              </p>
              <form action={requestErasureAction} className={styles.actions}>
                <button type="submit" className={buttonClass({ variant: "ink" })}>
                  Send the request
                </button>
                <Link href="/app/privacy" className={buttonClass({ variant: "ghost" })}>
                  Keep my data
                </Link>
              </form>
            </div>
          ) : (
            <div className={styles.actions}>
              <Link href="/app/privacy?confirm=erase#erase" className={buttonClass({ variant: "secondary" })}>
                Ask for deletion
              </Link>
            </div>
          )}
        </section>

        <section className={cn("card", styles.section)} aria-labelledby="else-title">
          <h2 id="else-title" className="t-h3">
            Something else
          </h2>
          <p>Wrong name or role? Ask your LCVP MXP to fix it in EXPA.</p>
          <p>
            For anything else, write to <a href={`mailto:${email}`}>{email}</a> or read the <Link href="/privacy">privacy notice</Link>.
          </p>
        </section>
        </div>
      </div>
    </>
  );
}
