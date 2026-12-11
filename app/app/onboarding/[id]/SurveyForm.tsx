"use client";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { REASONS } from "@/lib/onboarding/defaults";

import { surveyAction } from "../actions";
import s from "../onboarding.module.css";

type Saved = { reason: string; recommend: number; comment: string | null } | null;

export function SurveyForm({ journeyId, saved }: { journeyId: string; saved: Saved }) {
  return (
    <ActionForm action={surveyAction.bind(null, journeyId)} className={s.cardBody}>
      <SelectField
        name="reason"
        label="The main reason you're leaving"
        value={saved?.reason ?? ""}
        options={[{ value: "", label: "Pick one" }, ...Object.entries(REASONS).map(([value, label]) => ({ value, label }))]}
      />
      <div>
        <fieldset className={s.scale}>
          <legend>How likely are you to recommend AIESEC to a friend?</legend>
          {Array.from({ length: 11 }, (_, n) => (
            <label key={n}>
              <input type="radio" name="recommend" value={n} defaultChecked={saved?.recommend === n} aria-label={`${n} of 10`} />
              <span aria-hidden="true">{n}</span>
            </label>
          ))}
        </fieldset>
        <p className={s.scaleEnds} aria-hidden="true">
          <span>Not at all</span>
          <span>Very likely</span>
        </p>
      </div>
      <TextField name="comment" label="Anything else we should know" hint="Optional." long max={2000} value={saved?.comment ?? ""} />
      <div>
        <SaveButton>{saved ? "Save changes" : "Send"}</SaveButton>
      </div>
    </ActionForm>
  );
}
