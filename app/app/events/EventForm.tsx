"use client";

import { Video } from "lucide-react";
import Link from "next/link";

import { ActionForm, FormSection, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { KINDS } from "@/lib/events/defaults";
import type { FormState } from "@/lib/forms";

import s from "../meetings/meetings.module.css";

export type EventValues = { title: string; kind: string; officeId: string; date: string; from: string; endDate: string; to: string; place: string; link: string; about: string };

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  values: EventValues;
  hosts: { id: number; label: string }[];
  submit: string;
  cancel: string;
};

export function EventForm({ action, values, hosts, submit, cancel }: Props) {
  return (
    <ActionForm action={action} className="card card-pad">
      <FormSection title="What">
        <TextField name="title" label="Title" max={120} required value={values.title} />
        <div className={s.row2}>
          <SelectField name="kind" label="Kind" value={values.kind} options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} />
          {hosts.length > 1 ? (
            <SelectField name="officeId" label="Hosted by" value={values.officeId} options={hosts.map((h) => ({ value: String(h.id), label: h.label }))} />
          ) : (
            <input type="hidden" name="officeId" value={values.officeId} />
          )}
        </div>
      </FormSection>
      <FormSection title="When" hint="Beirut time.">
        <div className={s.row2}>
          <TextField name="date" label="Starts on" type="date" required value={values.date} />
          <TextField name="from" label="Starts at" type="time" required value={values.from} />
        </div>
        <div className={s.row2}>
          <TextField name="endDate" label="Ends on" hint="Leave empty if it ends the same day." type="date" value={values.endDate} />
          <TextField name="to" label="Ends at" type="time" required value={values.to} />
        </div>
      </FormSection>
      <FormSection title="Where" hint="A place, a link or both.">
        <div className={s.row2}>
          <TextField name="place" label="Place" max={200} value={values.place} />
          <div className={s.linkField}>
            <TextField name="link" label="Online link" type="url" max={500} value={values.link} />
            <a href="https://meet.new" target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "ghost", size: "sm" })}>
              <Video className="ic" aria-hidden />
              Create a Google Meet link
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </FormSection>
      <FormSection title="About" hint="Optional.">
        <TextField name="about" label="What it is and who it's for" long max={5000} value={values.about} />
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
