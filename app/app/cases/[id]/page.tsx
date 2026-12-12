import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { CASE_KINDS, CASE_OUTCOMES, CASE_STATUS } from "@/lib/compliance/values";
import { getCase, linkablePeople } from "@/lib/data/cases";
import { shortDate, shortDateTime } from "@/lib/format";

import s from "../../compliance.module.css";
import { addNoteAction, closeCaseAction, deleteCaseAction, linkPersonAction, moveCaseAction, reopenCaseAction, takeCaseAction, unlinkPersonAction } from "../actions";

export const metadata: Metadata = { title: "Case" };

type Case = Awaited<ReturnType<typeof getCase>>;

const STATUS_TAG = { OPEN: "tag-blue", ACTIVE: "tag-warning", CLOSED: "tag-neutral" } as const;
const OUTCOMES = [{ value: "", label: "Pick one" }, ...Object.entries(CASE_OUTCOMES).map(([value, label]) => ({ value, label }))];

function eventLine(e: Case["events"][number]) {
  const who = e.by ?? "Someone";
  switch (e.kind) {
    case "TAKEN":
      return `${who} took it`;
    case "MOVED":
      return `${who} moved it to the MC`;
    case "CLOSED":
      return `${who} closed it: ${CASE_OUTCOMES[e.outcome!].toLowerCase()}`;
    case "REOPENED":
      return `${who} reopened it`;
    default:
      return who;
  }
}

export default async function CasePage(props: PageProps<"/app/cases/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let found: Case;
  try {
    found = await getCase(actor, id);
  } catch (error) {
    if (error instanceof Forbidden) notFound();
    throw error;
  }
  const c = found;
  const closed = c.status === "CLOSED";
  const groups = closed ? [] : await linkablePeople(actor, id);
  const pick = { value: "", label: "Pick someone" };
  const sender = c.anonymous ? "anonymously" : c.reporter ? `by ${c.reporter.fullName}` : "by someone whose data was deleted";

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/cases">Cases</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{CASE_KINDS[c.kind]}</span>
          </nav>
          <h1 className="t-title">{CASE_KINDS[c.kind]}</h1>
          <p className="t-muted">
            {c.office}. Raised {shortDate(c.raisedOn)} {sender}.
          </p>
        </div>
      </div>
      <div className={s.layout}>
        <div className={s.stack}>
          <section className="card" aria-labelledby="raised">
            <div className="card-head">
              <h2 id="raised">What they wrote</h2>
            </div>
            <dl className={s.facts}>
              <div>
                <dt>What happened</dt>
                <dd>{c.what}</dd>
              </div>
              {c.happenedOn && (
                <div>
                  <dt>When</dt>
                  <dd>{shortDate(c.happenedOn)}</dd>
                </div>
              )}
              {c.involved && (
                <div>
                  <dt>Who was involved</dt>
                  <dd>{c.involved}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="card" aria-labelledby="history">
            <div className="card-head">
              <h2 id="history">History and notes</h2>
            </div>
            {c.events.length === 0 ? (
              <p className={s.empty}>Nothing yet.</p>
            ) : (
              <ol className={s.history}>
                {c.events.map((e) => (
                  <li key={e.id}>
                    {e.kind === "NOTE" ? <p className={s.text}>{e.body}</p> : <p className={s.what}>{eventLine(e)}</p>}
                    {e.kind === "CLOSED" && e.body && <p className={s.text}>{e.body}</p>}
                    <span className="t-sm t-muted">
                      {e.kind === "NOTE" && `${e.by ?? "Someone"}, `}
                      {shortDateTime(e.at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <ActionForm key={c.events.length} action={addNoteAction.bind(null, c.id)} className={s.body}>
              <TextField name="body" label="Add a note" hint="What you did or found out. Notes can't be changed later." value="" long max={2000} required />
              <div>
                <SaveButton>Add note</SaveButton>
              </div>
            </ActionForm>
          </section>
        </div>
        <div className={s.stack}>
          <section className="card" aria-labelledby="stands">
            <div className="card-head">
              <h2 id="stands">Where it stands</h2>
              <span className={`tag ${STATUS_TAG[c.status]}`}>{CASE_STATUS[c.status]}</span>
            </div>
            <div className={s.body}>
              <p>{c.handler ? `Handled by ${c.handler.id === actor.personId ? "you" : c.handler.fullName}.` : "Nobody has taken it yet."}</p>
              {closed && (
                <>
                  <p>
                    <strong>{CASE_OUTCOMES[c.outcome!]}</strong>, {shortDate(c.closedAt!)}.
                  </p>
                  <p className={s.text}>{c.summary}</p>
                </>
              )}
              {!closed && c.handler?.id !== actor.personId && (
                <form action={takeCaseAction.bind(null, c.id)}>
                  <button type="submit" className={buttonClass({ variant: "primary" })}>
                    Take it
                  </button>
                </form>
              )}
              {!closed && (
                <details className={s.more}>
                  <summary className={buttonClass({ variant: "secondary" })}>Close the case</summary>
                  <ActionForm action={closeCaseAction.bind(null, c.id)} className={s.narrow}>
                    <SelectField name="outcome" label="Outcome" value="" options={OUTCOMES} />
                    <TextField name="summary" label="What was decided" hint="Kept with the case. The person who raised it only sees that it's closed." value="" long max={1000} required />
                    <div>
                      <SaveButton>Close case</SaveButton>
                    </div>
                  </ActionForm>
                </details>
              )}
              {closed && (
                <div className={s.actions}>
                  <form action={reopenCaseAction.bind(null, c.id)}>
                    <button type="submit" className={buttonClass({ variant: "secondary" })}>
                      Reopen
                    </button>
                  </form>
                </div>
              )}
              {!closed && !c.onMc && (
                <form action={moveCaseAction.bind(null, c.id)} className={s.narrow}>
                  <div>
                    <button type="submit" className={buttonClass({ variant: "secondary" })}>
                      Move to the MC
                    </button>
                  </div>
                  <p className={s.note}>For a concern about the LC board, or one the MC should handle. You won&apos;t see it after.</p>
                </form>
              )}
              {c.canDelete && (
                <details className={s.more}>
                  <summary className={buttonClass({ variant: "ghost" })}>Delete case</summary>
                  <form action={deleteCaseAction.bind(null, c.id)} className={s.narrow}>
                    <p className={s.note}>The case, its notes and its links go for good. The audit log keeps that it existed.</p>
                    <div>
                      <button type="submit" className={buttonClass({ variant: "ink" })}>
                        Delete for good
                      </button>
                    </div>
                  </form>
                </details>
              )}
            </div>
          </section>
          <section className="card" aria-labelledby="involved">
            <div className="card-head">
              <h2 id="involved">People involved</h2>
            </div>
            {c.people.length > 0 && (
              <ul className={s.people}>
                {c.people.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/people/${p.id}`}>{p.fullName}</Link>
                    {!closed && (
                      <form action={unlinkPersonAction.bind(null, c.id, p.id)}>
                        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                          Unlink<span className="sr-only"> {p.fullName}</span>
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {closed ? (
              c.people.length === 0 && <p className={s.empty}>Nobody linked.</p>
            ) : (
              <ActionForm key={c.people.length} action={linkPersonAction.bind(null, c.id)} className={s.body}>
                <SelectField
                  name="personId"
                  label="Link someone"
                  hint="Linked people can never open this case, even if they handle cases."
                  value=""
                  options={groups.length === 1 ? [pick, ...groups[0].people.map((p) => ({ value: String(p.id), label: p.fullName }))] : [pick]}
                  groups={groups.length > 1 ? groups.map((g) => ({ label: g.label, options: g.people.map((p) => ({ value: String(p.id), label: p.fullName })) })) : []}
                />
                <div>
                  <SaveButton>Link</SaveButton>
                </div>
              </ActionForm>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
