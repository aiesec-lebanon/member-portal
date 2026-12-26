"use client";

import { Check, Plus } from "lucide-react";
import { useState } from "react";

import { ActionForm, SaveButton, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import type { FormState } from "@/lib/forms";

import s from "../recruitment.module.css";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function NameForm({ action, value, label, add }: { action: Action; value: string; label: string; add?: boolean }) {
  return (
    <ActionForm action={action} className={s.nameForm}>
      <label className="sr-only" htmlFor={`name-${label}`}>
        {label}
      </label>
      <input id={`name-${label}`} className="input" name="name" defaultValue={value} maxLength={80} required placeholder={add ? label : undefined} />
      <button type="submit" className={buttonClass({ variant: add ? "secondary" : "ghost", size: "sm", icon: !add })} aria-label={add ? undefined : `Save ${label}`}>
        {add ? <Plus className="ic" aria-hidden /> : <Check className="ic" aria-hidden />}
        {add && "Add"}
      </button>
    </ActionForm>
  );
}

export function TaskForm({ action, enabled, task, dueDays }: { action: Action; enabled: boolean; task: string; dueDays: number | null }) {
  const [on, setOn] = useState(enabled);
  return (
    <ActionForm action={action} className={s.taskStep}>
      <div className={s.rowBetween}>
        <strong>Task</strong>
        <input type="checkbox" name="enabled" role="switch" className={`switch ${s.switchInput}`} aria-checked={on} checked={on} onChange={(e) => setOn(e.target.checked)} aria-label="Use a task" />
      </div>
      <div className={s.taskStep} hidden={!on}>
        <TextField name="task" label="The task" long max={1000} placeholder="For example, a short case to solve." value={task} />
        <TextField name="dueDays" label="Days to send it" inputMode="numeric" max={2} value={dueDays ? String(dueDays) : "3"} />
      </div>
      <div>
        <SaveButton>Save</SaveButton>
      </div>
    </ActionForm>
  );
}

export function EmailForm({ action, subject, body }: { action: Action; subject: string; body: string }) {
  return (
    <ActionForm action={action} className={s.emailForm}>
      <TextField name="subject" label="Subject" max={200} required value={subject} />
      <div className="field">
        <label htmlFor="email-body">Message</label>
        <textarea id="email-body" className="textarea" name="body" rows={12} maxLength={5000} required defaultValue={body} />
      </div>
      <div className={s.saveRow}>
        <SaveButton>Save</SaveButton>
      </div>
    </ActionForm>
  );
}
