"use client";

import { useState } from "react";

import { ActionForm, FormSection, SaveButton, SelectField, TextField } from "@/components/app/forms";
import type { FormState } from "@/lib/forms";
import { AUDIENCES } from "@/lib/meetings/defaults";

import s from "../engagement.module.css";

export type AnnouncementValues = { title: string; body: string; link: string; audience: string; team: string; endsOn: string };

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  values: AnnouncementValues;
  teams: string[];
  submit: string;
};

export function AnnouncementForm({ action, values, teams, submit }: Props) {
  const [audience, setAudience] = useState(values.audience);
  return (
    <ActionForm action={action} className="card card-pad">
      <FormSection title="Announcement">
        <TextField name="title" label="Title" max={120} required value={values.title} />
        <TextField name="body" label="Message" long max={1000} required value={values.body} />
        <TextField name="link" label="Link" hint="Optional. A form, a photo album or a sign-up page." type="url" max={500} value={values.link} />
      </FormSection>
      <FormSection title="Who sees it">
        <div className={s.row2}>
          <div className="field">
            <label htmlFor="audience">For</label>
            <select id="audience" name="audience" className="select" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {Object.entries(AUDIENCES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {audience === "TEAM" ? (
            <SelectField name="team" label="Team" value={values.team} options={[{ value: "", label: "Pick a team" }, ...teams.map((t) => ({ value: t, label: t }))]} />
          ) : (
            <input type="hidden" name="team" value="" />
          )}
        </div>
        <div className={s.row2}>
          <TextField name="endsOn" label="Show until" hint="Up to 60 days from today. It shows on Home until then." type="date" required value={values.endsOn} />
        </div>
      </FormSection>
      <div className="form-actions">
        <SaveButton>{submit}</SaveButton>
      </div>
    </ActionForm>
  );
}
