"use client";

import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { ActionForm, CheckField, PublishButtons, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { CONSENT_VERSIONS } from "@/lib/content/consent";
import { PHOTOS, type PhotoKey } from "@/lib/content/photos";
import type { SectionDef } from "@/lib/content/sections";
import { PAGE_TEXT, PAGE_TEXT_KEYS, type PageText, type TextDef } from "@/lib/content/text";
import type { FormState } from "@/lib/forms";

import styles from "./editor.module.css";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;
type ItemValues = { title: string; body: string; note: string; image: string | null };

const FIELDS = ["title", "body", "note"] as const;

export function ItemForm({ def, item, action, extra }: { def: SectionDef; item: ItemValues | null; action: Action; extra?: ReactNode }) {
  // Fields in the order the section lists them.
  const fields = Object.keys(def).filter((k): k is (typeof FIELDS)[number] => (FIELDS as readonly string[]).includes(k));
  return (
    <ActionForm action={action} className={styles.form}>
      {fields.map((name) => {
        const field = def[name]!;
        return <TextField key={name} name={name} label={field.label} hint={field.hint} max={field.max} long={field.long} required value={item?.[name] ?? ""} />;
      })}
      {def.photo && (
        <SelectField
          name="image"
          label="Photo"
          value={item?.image ?? ""}
          options={[{ value: "", label: "No photo" }, ...(Object.keys(PHOTOS) as PhotoKey[]).map((k) => ({ value: k, label: PHOTOS[k].alt }))]}
        />
      )}
      <div className={styles.actions}>
        <PublishButtons />
        {extra}
      </div>
    </ActionForm>
  );
}

type QuoteValues = { quote: string; displayName: string; role: string; officeId: number | null; consentGivenOn: string | null; consentVersion: string | null };

export function QuoteForm({
  quote,
  offices,
  action,
  extra,
}: {
  quote: QuoteValues | null;
  offices: { value: string; label: string }[];
  action: Action;
  extra?: ReactNode;
}) {
  const onFile = Boolean(quote?.consentGivenOn && quote.consentVersion);
  const latest = CONSENT_VERSIONS[CONSENT_VERSIONS.length - 1];
  return (
    <ActionForm action={action} className={styles.form}>
      <TextField name="quote" label="Quote" max={280} long required value={quote?.quote ?? ""} />
      <div className={styles.two}>
        <TextField name="displayName" label="Name as shown" hint="First name and initial is enough." max={40} required value={quote?.displayName ?? ""} />
        <TextField name="role" label="Role" max={60} required value={quote?.role ?? ""} />
      </div>
      <SelectField name="officeId" label="Committee" value={quote?.officeId ? String(quote.officeId) : ""} options={[{ value: "", label: "Not shown" }, ...offices]} />
      <section className={styles.consent} aria-labelledby="consent-title">
        <h3 id="consent-title">
          <ShieldCheck className="ic" aria-hidden />
          Consent
          <span className={onFile ? "tag tag-success" : "tag tag-warning"}>{onFile ? "On file" : "Missing"}</span>
        </h3>
        <div className={styles.two}>
          <TextField name="consentGivenOn" label="Given on" type="date" value={quote?.consentGivenOn ?? ""} />
          <SelectField
            name="consentVersion"
            label="Wording they agreed to"
            value={quote?.consentVersion ?? ""}
            options={[{ value: "", label: "Not on file" }, ...CONSENT_VERSIONS.map((v) => ({ value: v.id, label: v.label }))]}
          />
        </div>
        <details>
          <summary>Read the {latest.label}</summary>
          <blockquote>{latest.text}</blockquote>
        </details>
        <CheckField
          name="consentConfirmed"
          checked={onFile}
          label="The member agreed in writing to show this quote with their name. If they withdraw, empty these fields and save as a draft."
        />
      </section>
      <div className={styles.actions}>
        <PublishButtons />
        {extra}
      </div>
    </ActionForm>
  );
}

export function PageTextForm({ text, action }: { text: PageText; action: Action }) {
  const groups = [...new Set(PAGE_TEXT_KEYS.map((k) => PAGE_TEXT[k].group))];
  return (
    <ActionForm action={action}>
      {groups.map((group) => (
        <section key={group} className={styles.group} aria-label={group}>
          <h2>{group}</h2>
          {PAGE_TEXT_KEYS.filter((k) => PAGE_TEXT[k].group === group).map((key) => {
            const def: TextDef = PAGE_TEXT[key];
            return (
              <TextField
                key={key}
                name={key}
                label={def.label}
                hint={def.hint}
                max={def.max}
                long={def.long}
                type={def.email ? "email" : "text"}
                required={!def.optional}
                value={text[key]}
              />
            );
          })}
        </section>
      ))}
      <div className={styles.actions}>
        <SaveButton>Save page text</SaveButton>
      </div>
    </ActionForm>
  );
}
