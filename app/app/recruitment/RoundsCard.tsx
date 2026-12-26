import { Pencil, Plus, Trash2 } from "lucide-react";

import { ActionForm, SaveButton, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { dayMonthUtc } from "@/lib/format";
import { roundState } from "@/lib/recruitment/rounds";

import { deleteRoundAction, saveRoundAction } from "./actions";
import s from "./recruitment.module.css";

type Round = { id: string; name: string; opensOn: Date; closesOn: Date; applications: number };

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function RoundForm({ round }: { round?: Round }) {
  return (
    <ActionForm action={saveRoundAction.bind(null, round?.id ?? null)} className={s.cardBody}>
      <TextField name="name" label="Name" placeholder="Spring 2027" max={40} required value={round?.name ?? ""} />
      <TextField name="opensOn" label="Opens" type="date" required value={round ? isoDay(round.opensOn) : ""} />
      <TextField name="closesOn" label="Closes" type="date" required value={round ? isoDay(round.closesOn) : ""} />
      <div className={s.saveRow}>
        <SaveButton>{round ? "Save" : "Add round"}</SaveButton>
      </div>
    </ActionForm>
  );
}

function State({ round, now }: { round: Round; now: Date }) {
  const state = roundState(round, now);
  if (state === "open") return <span className="tag tag-success">Open</span>;
  if (state === "upcoming") return <span className="tag tag-blue">Opens {dayMonthUtc(round.opensOn)}</span>;
  return <span className="tag tag-neutral">Closed</span>;
}

export function RoundsCard({ rounds, manage }: { rounds: Round[]; manage: boolean }) {
  const now = new Date();
  return (
    <section className="card card-pad" data-tour="rounds">
      <div className={s.rowBetween}>
        <h2 className="t-h3">Rounds</h2>
        {manage && (
          <details className={s.menuWrap}>
            <summary className={buttonClass({ variant: "secondary", size: "sm" })}>
              <Plus className="ic" aria-hidden />
              Add
            </summary>
            <div className={`card ${s.menu}`}>
              <RoundForm />
            </div>
          </details>
        )}
      </div>
      {rounds.length === 0 ? (
        <p className="t-sm t-muted">No rounds yet. Applications wait here until the first one is added.</p>
      ) : (
        <ul className={s.rounds}>
          {rounds.map((r) => (
            <li key={r.id}>
              <strong>{r.name}</strong>
              <span>
                {dayMonthUtc(r.opensOn)} to {dayMonthUtc(r.closesOn)}
              </span>
              <State round={r} now={now} />
              {manage && (
                <details className={s.menuWrap}>
                  <summary className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Edit ${r.name}`}>
                    <Pencil className="ic" aria-hidden />
                  </summary>
                  <div className={`card ${s.menu}`}>
                    <RoundForm round={r} />
                    {r.applications === 0 && (
                      <ActionForm action={deleteRoundAction.bind(null, r.id)}>
                        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                          <Trash2 className="ic" aria-hidden />
                          Delete round
                        </button>
                      </ActionForm>
                    )}
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
