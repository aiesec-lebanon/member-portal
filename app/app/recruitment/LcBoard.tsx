import { CalendarClock, ChevronRight, CopyCheck, History, Paperclip, Search, Settings2 } from "lucide-react";
import Link from "next/link";

import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import type { Actor } from "@/lib/access/policy";
import { hasAny } from "@/lib/access/rights";
import { type ApplicantRow, getLcBoard, listUnassigned, parseView, type RoundOption } from "@/lib/data/recruitment/board";
import { dayMonth, initials } from "@/lib/format";

import { first, type Params } from "../people/shared";
import { addKeptAction } from "./actions";
import s from "./recruitment.module.css";

type Query = { round?: string; lc?: string | number; step?: string; outcome?: string; kept?: string; q?: string };

export function boardHref(query: Query): string {
  const params = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])));
  const text = params.toString();
  return text ? `/app/recruitment?${text}` : "/app/recruitment";
}

export function RoundPicker({ rounds, round, query }: { rounds: RoundOption[]; round: RoundOption | null; query: Query }) {
  if (rounds.length === 0) return null;
  return (
    <span className={s.picker} data-tour="round">
      <SelectNav label="Round" value={boardHref({ ...query, round: round?.id })} options={rounds.map((r) => ({ href: boardHref({ ...query, round: r.id }), label: r.name }))} />
    </span>
  );
}

function Rows({ rows, action }: { rows: ApplicantRow[]; action?: (row: ApplicantRow) => React.ReactNode }) {
  if (rows.length === 0) return <p className={s.empty}>No one here.</p>;
  return (
    <div className={s.tableScroll}>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Area of interest</th>
            <th scope="col">Applied</th>
            <th scope="col">
              <span className="sr-only">CV</span>
            </th>
            {action && (
              <th scope="col">
                <span className="sr-only">Action</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td>
                <Link href={`/app/recruitment/${a.id}`} className={s.person}>
                  <span className="avatar avatar-blue" aria-hidden="true">
                    {initials(a.fullName)}
                  </span>
                  <strong>{a.fullName}</strong>
                  {a.twice && (
                    <span className="tag tag-warning" title="Applied twice this round">
                      <CopyCheck className="ic" aria-hidden />
                      Twice
                    </span>
                  )}
                  {a.keptFrom && (
                    <span className="tag tag-teal" title={`Kept from ${a.keptFrom}`}>
                      <History className="ic" aria-hidden />
                      {a.keptFrom}
                    </span>
                  )}
                </Link>
              </td>
              <td>{a.area}</td>
              <td className="t-num">{dayMonth(a.submittedAt)}</td>
              <td className={s.icon}>{a.hasCv && <Paperclip className="ic" aria-label="Has a CV" />}</td>
              {action && <td>{action(a)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Props = { actor: Actor; rounds: RoundOption[]; round: RoundOption | null; officeId: number | null; offices: { id: number; label: string }[]; params: Params };

export async function LcBoard({ actor, rounds, round, officeId, offices, params }: Props) {
  const national = actor.rights?.see === "all";
  const interviews = actor.rights && hasAny(actor.rights.interview);
  const base = { round: first(params.round), lc: national ? (officeId ?? "none") : first(params.lc) };
  const committees =
    offices.length > 1 || national ? (
      <span className={s.picker}>
        <SelectNav
          label="Committee"
          value={boardHref({ ...base, lc: officeId ?? "none" })}
          options={[...offices.map((o) => ({ href: boardHref({ ...base, lc: o.id }), label: o.label })), ...(national ? [{ href: boardHref({ ...base, lc: "none" }), label: "No committee" }] : [])]}
        />
      </span>
    ) : null;

  const head = (title: string, setup?: boolean) => (
    <>
      {national && (
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href={boardHref({ round: base.round })}>Recruitment</Link>
          <ChevronRight className="ic" aria-hidden />
          <span>{title}</span>
        </nav>
      )}
      <div className="page-head">
        <h1 className="t-title">{national ? title : "Recruitment"}</h1>
        <div className={s.headActions}>
          <RoundPicker rounds={rounds} round={round} query={base} />
          {committees}
          {interviews && (
            <Link href="/app/recruitment/interviews" className={buttonClass({ variant: "secondary" })}>
              <CalendarClock className="ic" aria-hidden />
              Your interviews
            </Link>
          )}
          {setup && officeId !== null && (
            <Link href={`/app/recruitment/setup?lc=${officeId}`} className={buttonClass({ variant: "secondary" })}>
              <Settings2 className="ic" aria-hidden />
              Setup
            </Link>
          )}
        </div>
      </div>
    </>
  );

  if (officeId === null) {
    return (
      <>
        {head("No committee")}
        <p className="t-muted">Their university matched no LC. Open one to move it to the right LC.</p>
        <Rows rows={await listUnassigned(actor, round)} />
      </>
    );
  }

  const view = parseView({ step: first(params.step), outcome: first(params.outcome), kept: first(params.kept), q: first(params.q) });
  const board = await getLcBoard(actor, officeId, round, view);
  const current = board.view;
  const addTo = round && board.canMove && "kept" in current ? round : null;

  return (
    <>
      {head(board.office.label, board.canSetup)}
      <nav className={s.steps} aria-label="Steps">
        {board.steps.map((step) => (
          <Link key={step.id} href={boardHref({ ...base, step: step.id })} aria-current={"step" in current && current.step === step.id ? "page" : undefined}>
            <span>{step.name}</span>
            <strong>{step.count}</strong>
          </Link>
        ))}
        <span className={s.stepsGap} aria-hidden />
        {board.outcomes.map((o) => (
          <Link key={o.key} href={boardHref({ ...base, outcome: o.key })} className={s.outcome} aria-current={"outcome" in current && current.outcome === o.key ? "page" : undefined}>
            <span>{o.label}</span>
            <strong>{o.count}</strong>
          </Link>
        ))}
      </nav>

      <div className={s.toolbar}>
        <form className={`search ${s.search}`} role="search" action="/app/recruitment">
          <label className="sr-only" htmlFor="applicant-search">
            Search applicants
          </label>
          <Search className="ic" aria-hidden />
          <input id="applicant-search" className="input" type="search" name="q" placeholder="Search by name or email" defaultValue={"search" in current ? current.search : ""} />
          {base.round && <input type="hidden" name="round" value={base.round} />}
          {base.lc !== undefined && <input type="hidden" name="lc" value={base.lc} />}
        </form>
        {board.kept.count > 0 && (
          <Link href={boardHref({ ...base, kept: "1" })} className={s.keptLink} aria-current={"kept" in current ? "page" : undefined}>
            <History className="ic" aria-hidden />
            {board.kept.count} kept from {board.kept.from ?? "earlier rounds"}
          </Link>
        )}
      </div>

      <Rows
        rows={board.applicants}
        action={
          addTo
            ? (a) => (
                <form action={addKeptAction.bind(null, a.id, addTo.id)}>
                  <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                    Add to {addTo.name}
                  </button>
                </form>
              )
            : undefined
        }
      />
    </>
  );
}
