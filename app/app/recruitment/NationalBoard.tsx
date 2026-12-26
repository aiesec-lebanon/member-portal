import { CheckCircle2, CircleAlert, FileX2 } from "lucide-react";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import { type Actor, can } from "@/lib/access/policy";
import { getPublicContent } from "@/lib/data/content";
import { getNationalBoard, type RoundOption } from "@/lib/data/recruitment/board";
import { cvsToDelete, formStatus, roundsWithCounts } from "@/lib/data/recruitment/rounds";
import { env } from "@/lib/env";
import { dayTime, shortDate } from "@/lib/format";

import { boardHref, RoundPicker } from "./LcBoard";
import s from "./recruitment.module.css";
import { RoundsCard } from "./RoundsCard";

function FormCard({ connected, status, onApplyPage }: { connected: boolean; status: Awaited<ReturnType<typeof formStatus>>; onApplyPage: boolean }) {
  const line = !connected
    ? "Not connected: the webhook secret isn't set on the server yet."
    : status.lastApplication
      ? `Connected. Last application ${dayTime(status.lastApplication)}.`
      : status.lastTest
        ? `Connected. Test received ${dayTime(status.lastTest)}. No applications yet.`
        : "Waiting for a test from AIESEC Forms.";
  const ok = connected && Boolean(status.lastApplication || status.lastTest);
  return (
    <section className="card card-pad">
      <h2 className="t-h3">Application form</h2>
      <p className={ok ? s.ok : "t-sm t-muted"}>
        {ok ? <CheckCircle2 className="ic" aria-hidden /> : null}
        {line}
      </p>
      {!onApplyPage && (
        <p className="t-sm t-muted">
          The apply page still shows the old form. Add the form link under Public site, Page text.
        </p>
      )}
    </section>
  );
}

export async function NationalBoard({ actor, rounds, round }: { actor: Actor; rounds: RoundOption[]; round: RoundOption | null }) {
  const manageRounds = can(actor, { action: "recruit.rounds" });
  const [board, roundList, status, cvs, content] = await Promise.all([
    getNationalBoard(actor, round),
    roundsWithCounts(actor),
    formStatus(actor),
    manageRounds ? cvsToDelete(actor) : [],
    getPublicContent(),
  ]);
  const query = { round: round?.id };
  const totals = board.columns.map((_, i) => board.rows.reduce((n, r) => n + (r.cells[i] ?? 0), 0));
  const outcomeTotals = board.outcomes.map((_, i) => board.rows.reduce((n, r) => n + r.outcomes[i], 0));
  const cvRounds = [...new Set(cvs.map((c) => c.roundName))];

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Recruitment</h1>
        <div className={s.headActions}>
          <RoundPicker rounds={rounds} round={round} query={{}} />
        </div>
      </div>
      <div className={s.nationalGrid}>
        <div className={s.stack}>
          <div className={s.tableScroll}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Committee</th>
                  {board.columns.map((c) => (
                    <th key={c.key} scope="col" className={s.num}>
                      {c.label}
                    </th>
                  ))}
                  {board.outcomes.map((o) => (
                    <th key={o.key} scope="col" className={s.num}>
                      {o.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {board.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      <Link href={boardHref({ ...query, lc: r.id })}>{r.label}</Link>
                    </th>
                    {r.cells.map((v, i) => (
                      <td key={board.columns[i].key} className={s.num}>
                        {v === null ? (
                          <span className={s.dash} title="Not a step in this LC">
                            –
                          </span>
                        ) : (
                          v || <span className="t-subtle">0</span>
                        )}
                      </td>
                    ))}
                    {r.outcomes.map((v, i) => (
                      <td key={board.outcomes[i].key} className={s.num}>
                        {v || <span className="t-subtle">0</span>}
                      </td>
                    ))}
                  </tr>
                ))}
                {board.unassigned > 0 && (
                  <tr>
                    <th scope="row">
                      <Link href={boardHref({ ...query, lc: "none" })}>No committee</Link>
                    </th>
                    <td className={s.num}>{board.unassigned}</td>
                    <td colSpan={board.columns.length + board.outcomes.length - 1} />
                  </tr>
                )}
                <tr className={s.total}>
                  <th scope="row">Total</th>
                  {totals.map((v, i) => (
                    <td key={board.columns[i].key} className={s.num}>
                      {v + (i === 0 ? board.unassigned : 0)}
                    </td>
                  ))}
                  {outcomeTotals.map((v, i) => (
                    <td key={board.outcomes[i].key} className={s.num}>
                      {v}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className={s.stack}>
          <RoundsCard rounds={roundList.map((r) => ({ id: r.id, name: r.name, opensOn: r.opensOn, closesOn: r.closesOn, applications: r.applications }))} manage={manageRounds} />
          <FormCard connected={Boolean(env().FORMS_WEBHOOK_SECRET)} status={status} onApplyPage={Boolean(content.text["apply.formLink"])} />
          {cvs.length > 0 && (
            <section className={`card card-pad ${s.todo}`}>
              <h2 className="t-h3">
                <FileX2 className="ic" aria-hidden />
                {cvs.length === 1 ? "1 CV" : `${cvs.length} CVs`} to delete in Drive
              </h2>
              <p className="t-sm t-muted">
                {cvRounds.join(", ")} applications were deleted on {shortDate(cvs[0].deletedAt)}. Their CVs are still in Drive.
              </p>
              <Link href="/app/recruitment/cvs" className={buttonClass({ variant: "secondary", size: "sm" })}>
                Show the list
              </Link>
            </section>
          )}
          {!manageRounds && rounds.length === 0 && (
            <p className="t-sm t-muted">
              <CircleAlert className="ic" aria-hidden /> No rounds yet. The MCVP MXP adds them.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
