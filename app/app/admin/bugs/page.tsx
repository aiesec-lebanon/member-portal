import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { listBugReports } from "@/lib/data/bugs";
import { shortDateTime } from "@/lib/format";
import { BUG_STATUS, BUG_TAG, type BugStatus } from "@/lib/platform/bugs";
import { cn } from "@/lib/utils";

import { first } from "../../people/shared";
import s from "../platform.module.css";
import { setBugStatusAction } from "./actions";

export const metadata: Metadata = { title: "Bug reports" };

const NEXT: Record<BugStatus, { status: BugStatus; label: string }[]> = {
  NEW: [
    { status: "LOOKING", label: "Looking into it" },
    { status: "FIXED", label: "Fixed" },
    { status: "WONT_FIX", label: "Won't fix" },
  ],
  LOOKING: [
    { status: "FIXED", label: "Fixed" },
    { status: "WONT_FIX", label: "Won't fix" },
  ],
  FIXED: [{ status: "LOOKING", label: "Reopen" }],
  WONT_FIX: [{ status: "LOOKING", label: "Reopen" }],
};

export default async function BugReportsPage(props: PageProps<"/app/admin/bugs">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "platform.manage" })) notFound();
  const show = first((await props.searchParams).show) === "closed" ? "closed" : "open";
  const reports = await listBugReports(actor, show === "open");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Bug reports</h1>
          <p className="t-muted">Problems people ran into in the portal. They see the status you set.</p>
        </div>
      </div>

      <nav className={cn("tabs", s.tabs)} aria-label="Reports">
        <Link href="/app/admin/bugs" aria-current={show === "open" ? "page" : undefined}>
          Open
        </Link>
        <Link href="/app/admin/bugs?show=closed" aria-current={show === "closed" ? "page" : undefined}>
          Closed
        </Link>
      </nav>

      {reports.length === 0 ? (
        <div className="card">
          <p className={s.empty}>{show === "open" ? "No open reports." : "Nothing closed yet."}</p>
        </div>
      ) : (
        <ul className={s.reports}>
          {reports.map((r) => (
            <li key={r.id} className="card">
              <div className={s.reportHead}>
                <div>
                  <h2>
                    <Link href={`/app/people/${r.reporter.id}`}>{r.reporter.fullName}</Link>
                  </h2>
                  <span className={s.muted}>{shortDateTime(r.createdAt)}</span>
                </div>
                <span className={`tag ${BUG_TAG[r.status]}`}>{BUG_STATUS[r.status]}</span>
              </div>
              <p className={s.what}>{r.what}</p>
              {r.image && (
                <a href={`/app/admin/bugs/${r.id}/image`} target="_blank" rel="noopener" className={s.shot}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- served from our own admin-only route */}
                  <img src={`/app/admin/bugs/${r.id}/image`} alt={`Screenshot from ${r.reporter.fullName}`} width={r.image.width} height={r.image.height} loading="lazy" />
                </a>
              )}
              <dl className={s.facts}>
                {r.page && (
                  <div>
                    <dt>Page</dt>
                    <dd>
                      <code>{r.page}</code>
                    </dd>
                  </div>
                )}
                {r.browser && (
                  <div>
                    <dt>Browser</dt>
                    <dd>{r.browser}</dd>
                  </div>
                )}
              </dl>
              <div className={s.actions}>
                {NEXT[r.status].map((n) => (
                  <form key={n.status} action={setBugStatusAction.bind(null, r.id, n.status, show)}>
                    <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })} aria-label={`${n.label}: ${r.reporter.fullName}'s report`}>
                      {n.label}
                    </button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
