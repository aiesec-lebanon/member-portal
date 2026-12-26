"use client";

import { ActionForm, SaveButton } from "@/components/app/forms";

import { handoverAction } from "../onboarding/actions";
import s from "../onboarding/onboarding.module.css";

export function HandoverForm({ positionId, body, saved }: { positionId: number; body: string; saved: string | null }) {
  const id = `handover-${positionId}`;
  return (
    <ActionForm action={handoverAction.bind(null, positionId)} className={s.cardBody}>
      <div className="field">
        <label htmlFor={id}>Your handover</label>
        <span className="hint" id={`${id}-hint`}>
          What you did, what&apos;s half done, who to talk to, where the files are, and what you&apos;d do differently.
        </span>
        <textarea id={id} className="textarea" name="body" rows={10} maxLength={20000} defaultValue={body} aria-describedby={`${id}-hint`} />
      </div>
      <div className={s.saveRow}>
        <SaveButton>Save</SaveButton>
        {saved && <span className="t-sm t-muted">Saved {saved}</span>}
      </div>
    </ActionForm>
  );
}
