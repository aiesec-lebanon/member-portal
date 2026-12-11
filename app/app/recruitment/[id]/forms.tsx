"use client";

import { ActionForm, SaveButton, TextField } from "@/components/app/forms";

import { scheduleAction, taskLinkAction } from "../actions";
import s from "../recruitment.module.css";

type Choice = { personId: number; name: string };

// Someone who already saved a scorecard stays an interviewer.
export function ScheduleForm({ id, interviewAt, choices, picked, locked }: { id: string; interviewAt: string; choices: Choice[]; picked: number[]; locked: number[] }) {
  return (
    <ActionForm action={scheduleAction.bind(null, id)} className={s.cardBody}>
      <TextField name="interviewAt" label="Time, in Beirut" type="datetime-local" value={interviewAt} />
      <fieldset className="field">
        <legend className="t-label">Interviewers</legend>
        <div className={s.checks}>
          {choices.map((c) => (
            <label key={c.personId} className="check">
              <input type="checkbox" name="interviewer" value={c.personId} defaultChecked={picked.includes(c.personId)} disabled={locked.includes(c.personId)} />
              <span>{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={s.saveRow}>
        <SaveButton>Save</SaveButton>
      </div>
    </ActionForm>
  );
}

export function TaskLinkForm({ id, value }: { id: string; value: string }) {
  return (
    <ActionForm action={taskLinkAction.bind(null, id)}>
      <TextField name="taskLink" label="Link to their answer" type="url" placeholder="https://" max={500} value={value} />
      <div className={s.saveRow}>
        <SaveButton>Save link</SaveButton>
      </div>
    </ActionForm>
  );
}
