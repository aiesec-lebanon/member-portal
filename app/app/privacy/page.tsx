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
          <p className="sub">What the portal holds about you, and how to get a copy or have it deleted.</p>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={cn("card", styles.section)} aria-labelledby="held-title">
          <h2 id="held-title" className="t-h3">
            What the portal holds
          </h2>
          <dl className={styles.held}>
            <dt>Name and EXPA ID</dt>
            <dd>From EXPA, when you sign in and every night.</dd>
            <dt>Positions</dt>
            <dd>Your roles, committees, functions and dates, from EXPA.</dd>
            <dt>Your details</dt>
            <dd>
              Phone, email, studies and birthday, copied from your EXPA profile when you sign in, or added by you.{" "}
              <Link href="/app/profile/details">Check or change them</Link>.
            </dd>
            <dt>Emergency contact</dt>
            <dd>Only if you add one. Cleared when you no longer hold a position.</dd>
            <dt>Sign-ins</dt>
            <dd>When you signed in and were last active. Kept 90 days after they end.</dd>
            <dt>Security log</dt>
            <dd>Codes for what you did in the portal, such as signing in. Kept up to 24 months.</dd>
          </dl>
        </section>

        <section className={cn("card", styles.section)} aria-labelledby="copy-title">
          <h2 id="copy-title" className="t-h3">
            Download a copy
          </h2>
          <p>A file with everything above, in JSON. Any text editor can open it.</p>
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
            The data protection officer signs you out everywhere, deletes your sign-ins and hides you from the portal. Your name and the
            roles you held stay in AIESEC in Lebanon&apos;s role history. If you sign in again later, the portal starts a new record.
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
          <p>
            Names and positions come from EXPA. If something is wrong, ask your LCVP Talent Management to correct it in EXPA, and the
            portal updates overnight.
          </p>
          <p>
            To object to a use of your data or for any other request, write to <a href={`mailto:${email}`}>{email}</a>. The{" "}
            <Link href="/privacy">privacy notice</Link> explains your rights.
          </p>
        </section>
      </div>
    </>
  );
}
