"use client";

import { useState } from "react";

import { ActionForm, SaveButton, TextField } from "@/components/app/forms";
import { SCALE } from "@/lib/recruitment/defaults";

import { scorecardAction } from "../actions";
import s from "../recruitment.module.css";

type Props = { id: string; criteria: { id: string; name: string }[]; scores: Record<string, number>; note: string; saved: boolean };

export function ScorecardForm({ id, criteria, scores, note, saved }: Props) {
  const [picked, setPicked] = useState(scores);
  const count = criteria.filter((c) => picked[c.id]).length;
  return (
    <ActionForm action={scorecardAction.bind(null, id)}>
      <fieldset className={s.scale}>
        <legend className="sr-only">Scores, 1 to 4</legend>
        <div className={s.scaleHead} aria-hidden="true">
          <span />
          {SCALE.map((label, n) => (
            <span key={label}>
              {n + 1} {label}
            </span>
          ))}
        </div>
        {criteria.map((c) => (
          <div key={c.id} className={s.scaleRow} role="radiogroup" aria-labelledby={`c-${c.id}`}>
            <span id={`c-${c.id}`}>{c.name}</span>
            {SCALE.map((label, n) => (
              <span key={label}>
                <input
                  type="radio"
                  id={`s-${c.id}-${n + 1}`}
                  name={`score_${c.id}`}
                  value={n + 1}
                  defaultChecked={scores[c.id] === n + 1}
                  onChange={() => setPicked((p) => ({ ...p, [c.id]: n + 1 }))}
                />
                <label htmlFor={`s-${c.id}-${n + 1}`} aria-label={`${n + 1} ${label}`}>
                  {n + 1}
                </label>
              </span>
            ))}
          </div>
        ))}
      </fieldset>
      <TextField name="note" label="Note" long max={2000} value={note} />
      <div className={s.saveRow}>
        <SaveButton>{saved ? "Save changes" : "Save scorecard"}</SaveButton>
        <span className="t-sm t-muted" aria-live="polite">
          {count} of {criteria.length} scored
        </span>
      </div>
    </ActionForm>
  );
}
