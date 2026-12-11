import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { listPrivacyRequests } from "@/lib/data/privacy";
import { shortDate } from "@/lib/format";
import { replyBy } from "@/lib/privacy";
import { cn } from "@/lib/utils";

import { closeRequestAction } from "./actions";
import styles from "./requests.module.css";

export const metadata: Metadata = { title: "Privacy requests" };

const KINDS = { ERASURE: "Delete their data", RECTIFICATION: "Correct their data", OBJECTION: "Object to a use", RESTRICTION: "Pause a use", OTHER: "Other" };
const TABS = [
  { status: "OPEN", label: "Open" },
  { status: "DONE", label: "Done" },
  { status: "REJECTED", label: "Rejected" },
] as const;

export default async function PrivacyRequestsPage(props: PageProps<"/app/admin/privacy">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "privacy.manage" })) notFound();

  const params = await props.searchParams;
  const status = TABS.find((t) => t.status === params.status)?.status ?? "OPEN";
  const requests = await listPrivacyRequests(actor, status);
  const confirming = status === "OPEN" ? requests.find((r) => r.id === params.confirm && r.kind === "ERASURE") : undefined;
  const now = new Date();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Privacy requests</h1>
          <p className="sub">Requests members sent about their data. Reply within one month of the request.</p>
        </div>
      </div>

      <nav className={cn("tabs", styles.tabs)} aria-label="Request status">
        {TABS.map((t) => (
          <Link key={t.status} href={t.status === "OPEN" ? "/app/admin/privacy" : `/app/admin/privacy?status=${t.status}`} aria-current={t.status === status ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {confirming && (
        <div className={cn("alert alert-warning", styles.confirm)} role="alert">
          <p>
            <strong>Delete {confirming.person.fullName}&apos;s data?</strong> This signs them out everywhere, deletes their sign-ins and
            hides them from the portal. Their name and role history stay. Tell them once it is done.
          </p>
          <form action={closeRequestAction.bind(null, confirming.id, "DONE")}>
            <button type="submit" className={buttonClass({ variant: "ink" })}>
              Delete their data
            </button>
            <Link href="/app/admin/privacy" className={buttonClass({ variant: "ghost" })}>
              Cancel
            </Link>
          </form>
        </div>
      )}

      <div className={cn("card", styles.tableCard)}>
        {requests.length === 0 ? (
          <p className={styles.empty}>{status === "OPEN" ? "No open requests." : "Nothing here yet."}</p>
        ) : (
          <div className={styles.tableScroll}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Request</th>
                  <th scope="col">Asked</th>
                  <th scope="col">{status === "OPEN" ? "Reply by" : "Closed"}</th>
                  {status === "OPEN" && (
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const due = replyBy(r.createdAt);
                  return (
                    <tr key={r.id}>
                      <td className={styles.person}>
                        <strong>{r.person.fullName}</strong>
                        <small>EXPA {r.person.id}</small>
                      </td>
                      <td>{KINDS[r.kind]}</td>
                      <td>{shortDate(r.createdAt)}</td>
                      {status === "OPEN" ? (
                        <>
                          <td>
                            <span className={styles.due}>
                              {shortDate(due)}
                              {due < now && <span className="tag tag-danger">Overdue</span>}
                            </span>
                          </td>
                          <td>
                            <div className={styles.actions}>
                              {r.kind === "ERASURE" ? (
                                <Link href={`/app/admin/privacy?confirm=${r.id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
                                  Delete data
                                </Link>
                              ) : (
                                <form action={closeRequestAction.bind(null, r.id, "DONE")}>
                                  <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                                    Mark done
                                  </button>
                                </form>
                              )}
                              <form action={closeRequestAction.bind(null, r.id, "REJECTED")}>
                                <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })} aria-label={`Reject ${r.person.fullName}'s request`}>
                                  Reject
                                </button>
                              </form>
                            </div>
                          </td>
                        </>
                      ) : (
                        <td>{r.closedAt && shortDate(r.closedAt)}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
