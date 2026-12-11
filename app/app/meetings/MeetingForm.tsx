"use client";

import { useState } from "react";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import type { FormState } from "@/lib/forms";
import { AUDIENCES, KINDS } from "@/lib/meetings/defaults";

import s from "./meetings.module.css";

export type MeetingValues = {
  title: string;
  kind: string;
  date: string;
  from: string;
  to: string;
  place: string;
  link: string;
  audience: string;
  team: string;
  agenda: string;
};

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  values: MeetingValues;
  teams: string[];
  // Who is expected is set when a meeting is planned; afterwards it is edited person by person.
  fixedAudience?: string;
  submit: string;
};

export function MeetingForm({ action, values, teams, fixedAudience, submit }: Props) {
  const [audience, setAudience] = useState(values.audience);
  return (
    <ActionForm action={action} className={`card card-pad ${s.form}`}>
      <TextField name="title" label="Title" max={120} required value={values.title} />
      <SelectField name="kind" label="Kind" value={values.kind} options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} />
      <div className={s.row}>
        <TextField name="date" label="Date" type="date" required value={values.date} />
        <TextField name="from" label="Starts" hint="Beirut time" type="time" required value={values.from} />
        <TextField name="to" label="Ends" type="time" required value={values.to} />
      </div>
      <div className={s.row2}>
        <TextField name="place" label="Place" hint="Where people meet, if in person." max={200} value={values.place} />
        <TextField name="link" label="Online link" hint="Only the people expected and the committee's leaders see it." type="url" max={500} value={values.link} />
      </div>
      {fixedAudience ? (
        <>
          <input type="hidden" name="audience" value={values.audience} />
          <input type="hidden" name="team" value={values.team} />
          <p className="t-sm t-muted">Expected: {fixedAudience}. Add or remove people on the meeting&apos;s page.</p>
        </>
      ) : (
        <div className={s.row2}>
          <div className="field">
            <label htmlFor="audience">Who is expected</label>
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
      )}
      <TextField name="agenda" label="Agenda" hint="Optional." long max={5000} value={values.agenda} />
      <div>
        <SaveButton>{submit}</SaveButton>
      </div>
    </ActionForm>
  );
}
