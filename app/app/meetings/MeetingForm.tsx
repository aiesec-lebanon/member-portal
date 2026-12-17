"use client";

import { Video } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ActionForm, ChoiceField, FormSection, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import type { FormState } from "@/lib/forms";
import { AUDIENCES, KINDS, REPEATS } from "@/lib/meetings/defaults";
import { MAX_SERIES } from "@/lib/meetings/series";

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
  // New meetings can repeat; an edit to one with later meetings in its series asks how far it goes.
  repeatable?: boolean;
  laterInSeries?: boolean;
  submit: string;
  cancel: string;
};

export function MeetingForm({ action, values, teams, fixedAudience, repeatable, laterInSeries, submit, cancel }: Props) {
  const [audience, setAudience] = useState(values.audience);
  const [repeat, setRepeat] = useState("NONE");
  const [ends, setEnds] = useState("AFTER");
  return (
    <ActionForm action={action} className="card card-pad">
      <FormSection title="What">
        <TextField name="title" label="Title" max={120} required value={values.title} />
        <div className={s.row2}>
          <SelectField
            name="kind"
            label="Kind"
            hint="Conferences, socials and info sessions go in Events."
            value={values.kind}
            options={Object.entries(KINDS)
              .filter(([value]) => value !== "EVENT" || values.kind === "EVENT")
              .map(([value, label]) => ({ value, label }))}
          />
        </div>
      </FormSection>
      <FormSection title="When" hint="Beirut time.">
        <div className={s.row}>
          <TextField name="date" label="Date" type="date" required value={values.date} />
          <TextField name="from" label="Starts" type="time" required value={values.from} />
          <TextField name="to" label="Ends" type="time" required value={values.to} />
        </div>
        {repeatable && (
          <div className={s.row}>
            <div className="field">
              <label htmlFor="repeat">Repeat</label>
              <select id="repeat" name="repeat" className="select" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                {Object.entries(REPEATS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {repeat !== "NONE" && (
              <>
                <div className="field">
                  <label htmlFor="ends">Stops</label>
                  <select id="ends" name="ends" className="select" value={ends} onChange={(e) => setEnds(e.target.value)}>
                    <option value="AFTER">After</option>
                    <option value="ON">On a day</option>
                  </select>
                </div>
                {ends === "AFTER" ? (
                  <TextField name="times" label="Meetings" hint={`Up to ${MAX_SERIES}, this one included.`} type="number" min="2" step="1" inputMode="numeric" value="4" />
                ) : (
                  <TextField name="until" label="Last day" type="date" value="" />
                )}
              </>
            )}
          </div>
        )}
        {laterInSeries && (
          <ChoiceField
            name="scope"
            label="Change"
            className="chips"
            value="ONE"
            options={[
              { value: "ONE", label: "This meeting" },
              { value: "LATER", label: "This and later ones" },
            ]}
            hint="Later ones move by the same number of days and take these times."
          />
        )}
      </FormSection>
      <FormSection title="Where">
        <div className={s.row2}>
          <TextField name="place" label="Place" hint="Where people meet, if in person." max={200} value={values.place} />
          <div className={s.linkField}>
            <TextField name="link" label="Online link" hint="Only the people expected and the committee's leaders see it." type="url" max={500} value={values.link} />
            {/* meet.new makes a fresh room in the leader's own Google account; they paste its link above. */}
            <a href="https://meet.new" target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "ghost", size: "sm" })}>
              <Video className="ic" aria-hidden />
              Create a Google Meet link
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </FormSection>
      <FormSection title="Who">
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
      </FormSection>
      <FormSection title="Agenda" hint="Optional.">
        <TextField name="agenda" label="What you'll cover" long max={5000} value={values.agenda} />
      </FormSection>
      <div className="form-actions">
        <SaveButton>{submit}</SaveButton>
        <Link href={cancel} className={buttonClass({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </ActionForm>
  );
}
