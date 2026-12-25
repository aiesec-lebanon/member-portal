import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SaveButton } from "@/components/app/forms";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { listSyncRuns } from "@/lib/data/sync";
import { shortDateTime } from "@/lib/format";
import { failureText, type RunOutcome, runOutcome, type SyncCounts, syncSummary } from "@/lib/platform/sync";
import { cn } from "@/lib/utils";

import { first } from "../../people/shared";
import s from "../platform.module.css";
import { syncNowAction } from "./actions";

export const metadata: Metadata = { title: "Member sync" };
// A full sync can take most of a minute.
export const maxDuration = 60;

const RESULTS = {
  ok: { tone: "success", text: "Synced. People, roles and access are up to date." },
  failed: { tone: "danger", text: "The sync didn't finish. Try again in a few minutes." },
  running: { tone: "warning", text: "A sync is already running. Check back in a few minutes." },
  limit: { tone: "warning", text: "That's 6 syncs in the last hour. Try again later." },
} as const;

const OUTCOME: Record<RunOutcome, { tag: string; label: string }> = {
  succeeded: { tag: "tag-success", label: "Done" },
  failed: { tag: "tag-danger", label: "Failed" },
  running: { tag: "tag-blue", label: "Running" },
  unfinished: { tag: "tag-warning", label: "Didn't finish" },
};

export default async function SyncPage(props: PageProps<"/app/admin/sync">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "platform.manage" })) notFound();
  const [runs, params] = await Promise.all([listSyncRuns(actor), props.searchParams]);
  const result = RESULTS[first(params.result) as keyof typeof RESULTS];
  const now = new Date();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Member sync</h1>
          <p className="t-muted">People, roles and offices come from EXPA every night. Sync now to bring in today&apos;s changes.</p>
        </div>
      </div>

      <div className={s.stack}>
        {result && (
          <div className={`alert alert-${result.tone}`} role="status">
            {result.tone === "success" ? <CircleCheck className="ic" aria-hidden /> : <CircleAlert className="ic" aria-hidden />}
            <p>{result.text}</p>
          </div>
        )}
        <form action={syncNowAction} data-tour="sync-now">
          <SaveButton busy="Syncing, this takes up to a minute">
            <RefreshCw className="ic" aria-hidden />
            Sync now
          </SaveButton>
        </form>

        <section className={cn("card", s.tableCard)} aria-labelledby="runs">
          <div className="card-head">
            <h2 id="runs">Recent syncs</h2>
          </div>
          {runs.length === 0 ? (
            <p className={s.empty}>No syncs yet.</p>
          ) : (
            <div className={s.tableScroll} role="group" aria-labelledby="runs" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Started</th>
                    <th scope="col">By</th>
                    <th scope="col">Result</th>
                    <th scope="col">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => {
                    const outcome = runOutcome(r, now);
                    const lines = syncSummary(r.counts as SyncCounts | null);
                    return (
                      <tr key={r.id}>
                        <td className={s.nowrap}>{shortDateTime(r.startedAt)}</td>
                        <td>{r.requestedBy?.fullName ?? "Every night"}</td>
                        <td>
                          <span className={`tag ${OUTCOME[outcome].tag}`}>{OUTCOME[outcome].label}</span>
                        </td>
                        <td className={s.muted}>{outcome === "failed" ? failureText(r.errorCode) : lines.join(", ")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
