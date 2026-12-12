import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { checkInOffices, driftList } from "@/lib/data/checkins";
import { listPulses } from "@/lib/data/pulse";
import { PULSE_QUESTION, PULSE_SCALE } from "@/lib/engagement/values";
import { functionName, shortDate } from "@/lib/format";

import { first, toInt } from "../people/shared";
import s from "../engagement.module.css";
import { closePulseAction, logCheckInAction, openPulseAction } from "./actions";

export const metadata: Metadata = { title: "Check-ins" };

const href = (lc: number | undefined, pulse: boolean) => {
  const params = new URLSearchParams([...(lc ? [["lc", String(lc)]] : []), ...(pulse ? [["tab", "pulse"]] : [])]);
  return params.size ? `/app/check-ins?${params}` : "/app/check-ins";
};

async function Members({ officeId }: { officeId: number }) {
  const actor = await requireActor();
  const { flagged, recent } = await driftList(actor, officeId);
  return (
    <div className={s.layout}>
      <section className="card" aria-labelledby="drift">
        <div className="card-head">
          <h2 id="drift">Might need a check-in</h2>
        </div>
        {flagged.length === 0 ? (
          <p className={s.empty}>Nobody stands out. People show here when they miss their last 2 meetings or don&apos;t sign in for 30 days.</p>
        ) : (
          <ul className={s.drift}>
            {flagged.map((m) => (
              <li key={m.id}>
                <div>
                  <Link href={`/app/people/${m.id}`}>{m.fullName}</Link>
                  <span className="t-sm t-muted">{m.functions.map(functionName).join(", ")}</span>
                  <span className={s.reasons}>
                    {m.reasons.map((r) => (
                      <span key={r} className="tag tag-warning">
                        {r}
                      </span>
                    ))}
                  </span>
                </div>
                <details>
                  <summary className={buttonClass({ variant: "secondary", size: "sm" })}>Log a check-in</summary>
                  <ActionForm action={logCheckInAction.bind(null, m.id, officeId)} className={s.logForm}>
                    <TextField name="note" label={`What you talked about with ${m.fullName}`} hint="Seen by people who check in with this committee, and by the member if they download their data. They leave this list for 30 days." long max={500} required value="" />
                    <div>
                      <SaveButton>Save</SaveButton>
                    </div>
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card" aria-labelledby="recent">
        <div className="card-head">
          <h2 id="recent">Recent check-ins</h2>
        </div>
        {recent.length === 0 ? (
          <p className={s.empty}>None yet.</p>
        ) : (
          <ul className={s.notes}>
            {recent.map((c) => (
              <li key={c.id}>
                <Link href={`/app/people/${c.personId}`}>{c.fullName}</Link>
                <p>{c.note}</p>
                <span>
                  {c.by ? `${c.by}, ` : ""}
                  {shortDate(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const SCORE_TAG = ["tag-danger", "tag-warning", "tag-neutral", "tag-success", "tag-success"];

async function Pulses({ officeId }: { officeId: number }) {
  const actor = await requireActor();
  const pulses = await listPulses(actor, officeId);
  const open = pulses.some((p) => p.open);
  return (
    <div className={s.posts}>
      {!open && (
        <section className="card" aria-labelledby="open">
          <div className="card-head">
            <h2 id="open">Ask how people are doing</h2>
          </div>
          <ActionForm action={openPulseAction.bind(null, officeId)} className={s.body}>
            <p className="t-muted">
              Everyone in the committee sees &ldquo;{PULSE_QUESTION}&rdquo; on Home, with room for a comment. You see each answer and who hasn&apos;t answered.
            </p>
            <SelectField
              name="days"
              label="Open for"
              value="7"
              options={[
                { value: "3", label: "3 days" },
                { value: "7", label: "A week" },
                { value: "14", label: "Two weeks" },
              ]}
            />
            <div>
              <SaveButton>Open pulse</SaveButton>
            </div>
          </ActionForm>
        </section>
      )}
      {pulses.map((p) => (
        <section key={p.id} className="card" aria-labelledby={`pulse-${p.id}`}>
          <div className="card-head">
            <h2 id={`pulse-${p.id}`}>
              {shortDate(p.opensAt)} to {shortDate(p.closesAt)}
            </h2>
            {p.open && (
              <form action={closePulseAction.bind(null, p.id)}>
                <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                  Close now
                </button>
              </form>
            )}
          </div>
          <div className={s.body}>
            {p.results ? (
              <>
                <p>
                  <strong>{p.results.average.toLocaleString("en-GB")}</strong> out of 5 from {p.count} {p.count === 1 ? "answer" : "answers"}
                  {p.open && " so far"}.
                </p>
                <ul className={s.results} aria-label="Answers by score">
                  {PULSE_SCALE.map((label, i) => (
                    <li key={label}>
                      <span>{label}</span>
                      <span className={s.bar} aria-hidden="true">
                        <i style={{ width: `${(p.results!.spread[i] / p.count) * 100}%` }} />
                      </span>
                      <span>{p.results!.spread[i]}</span>
                    </li>
                  ))}
                </ul>
                <h3 className="t-sm">Who answered</h3>
                <ul className={s.answers}>
                  {p.answers.map((a, i) => (
                    <li key={i}>
                      <strong>{a.name ?? "No name"}</strong>
                      <span className={`tag ${SCORE_TAG[a.score - 1]}`}>{PULSE_SCALE[a.score - 1]}</span>
                      {a.comment && <p>{a.comment}</p>}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="t-muted">No answers{p.open && " yet"}.</p>
            )}
            {p.notAnswered.length > 0 && (
              <>
                <h3 className="t-sm">{p.open ? "Not answered yet" : "Didn't answer"}</h3>
                <ul className={s.names}>
                  {p.notAnswered.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

export default async function CheckInsPage(props: PageProps<"/app/check-ins">) {
  const actor = await requireActor();
  const offices = await checkInOffices(actor);
  if (offices.length === 0) notFound();
  const params = await props.searchParams;
  const office = offices.find((o) => o.id === toInt(first(params.lc))) ?? offices[0];
  const pulse = first(params.tab) === "pulse";
  const pick = offices.length > 1 ? office.id : undefined;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Check-ins</h1>
          <p className="t-muted">Notice early when someone drifts, and ask the committee how it&apos;s going.</p>
        </div>
        {offices.length > 1 && <SelectNav label="Committee" value={href(office.id, pulse)} options={offices.map((o) => ({ href: href(o.id, pulse), label: o.label }))} />}
      </div>
      <nav className={`pill-nav ${s.tabs}`} aria-label="Check-ins">
        <Link href={href(pick, false)} aria-current={pulse ? undefined : "page"}>
          Members
        </Link>
        <Link href={href(pick, true)} aria-current={pulse ? "page" : undefined}>
          Pulse
        </Link>
      </nav>
      {pulse ? <Pulses officeId={office.id} /> : <Members officeId={office.id} />}
    </>
  );
}
