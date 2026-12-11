import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionForm, ErrorSummary, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { ButtonLink } from "@/components/ui/Button";
import { Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getDetailsEditor } from "@/lib/data/details";
import { displayPhone, type ExpaField, fieldSource, OTHER_UNIVERSITY } from "@/lib/people/details";
import { cn } from "@/lib/utils";

import { saveDetailsAction } from "./actions";
import styles from "./details.module.css";

export const metadata: Metadata = { title: "Your details" };

const LABELS = {
  phone: "Phone",
  email: "Email",
  birthday: "Birthday",
  university: "University",
  universityOther: "University name",
  fieldOfStudy: "Field of study",
  graduationYear: "Graduation year",
  emergencyName: "Contact's name",
  emergencyRelation: "Relationship",
  emergencyPhone: "Their phone",
};

const SOURCE_HINT = { expa: "From your EXPA profile.", member: "Changed here. EXPA keeps its own." };

export default async function DetailsPage() {
  const actor = await requireActor();
  const { details: d, universities } = await getDetailsEditor(actor).catch((error: unknown) => {
    if (error instanceof Forbidden) notFound();
    throw error;
  });
  const hint = (field: ExpaField, fallback?: string) => {
    const source = fieldSource(d, d?.memberFields ?? [], field);
    return source ? SOURCE_HINT[source] : fallback;
  };

  const thisYear = new Date().getUTCFullYear();
  const years = new Set(Array.from({ length: 21 }, (_, i) => thisYear - 12 + i));
  if (d?.graduationYear) years.add(d.graduationYear);
  const university = d?.universityOther ? OTHER_UNIVERSITY : (d?.universityId ?? "");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Your details</h1>
          <p className="sub">We fill in what your EXPA profile has. Changes here stay in the portal and never change EXPA.</p>
        </div>
      </div>

      <div className={cn("card", styles.who)}>
        <ShieldCheck className="ic" aria-hidden />
        <p>
          <strong>Who sees these:</strong> your LC president, your team&apos;s vice president, the talent management and member experience
          vice presidents of your LC and the Member Committee, and the Member Committee president. Other members never see them.
        </p>
      </div>

      <section className={cn("card", styles.card)} aria-label="Your details">
        <ActionForm action={saveDetailsAction} className={styles.form}>
          <ErrorSummary title="Some answers need a fix before saving." labels={LABELS} />
          <p className={styles.note}>Every field is optional. Empty a field you changed to use EXPA&apos;s again.</p>
          <fieldset>
            <legend>About you</legend>
            <div className={styles.pair}>
              <TextField
                name="phone"
                label="Phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={d?.phone ? displayPhone(d.phone) : ""}
                hint={hint("phone", "Lebanese, or with its country code.")}
                max={30}
              />
              <TextField name="email" label="Email" type="email" autoComplete="email" value={d?.email ?? ""} hint={hint("email")} max={200} />
            </div>
            <div className={styles.pair}>
              <TextField
                name="birthday"
                label="Birthday"
                type="date"
                value={d?.birthday?.toISOString().slice(0, 10) ?? ""}
                hint={hint("birthday", "Organisers use it to check age for trips.")}
              />
            </div>
          </fieldset>
          <fieldset>
            <legend>Studies</legend>
            <div className={styles.pair}>
              <SelectField
                name="university"
                label="University"
                value={university}
                hint={hint("university", "Pick Other to type its name.")}
                options={[
                  { value: "", label: "Choose your university" },
                  ...universities.map((u) => ({ value: u.id, label: u.note ? `${u.title} (${u.note})` : u.title })),
                  { value: OTHER_UNIVERSITY, label: "Other" },
                ]}
              />
              <SelectField
                name="graduationYear"
                label="Graduation year"
                value={d?.graduationYear ? String(d.graduationYear) : ""}
                hint={hint("graduationYear", "Expected, or when you graduated.")}
                options={[{ value: "", label: "Choose a year" }, ...[...years].sort().map((y) => ({ value: String(y), label: String(y) }))]}
              />
            </div>
            <div className={cn(styles.pair, styles.other)}>
              <TextField name="universityOther" label="University name" value={d?.universityOther ?? ""} max={120} />
            </div>
            <div className={styles.pair}>
              <TextField name="fieldOfStudy" label="Field of study" value={d?.fieldOfStudy ?? ""} hint={hint("fieldOfStudy")} max={100} />
            </div>
          </fieldset>
          <fieldset>
            <legend>Emergency contact</legend>
            <p className={styles.note}>
              Not in EXPA. Someone we can call if something happens at an AIESEC event. Tell them you&apos;re adding them. Only your LC
              president and people leads see it.
            </p>
            <div className={styles.pair}>
              <TextField name="emergencyName" label="Contact's name" autoComplete="off" value={d?.emergencyName ?? ""} max={100} />
              <TextField name="emergencyRelation" label="Relationship" value={d?.emergencyRelation ?? ""} placeholder="Such as parent or sibling" max={40} />
            </div>
            <div className={styles.pair}>
              <TextField
                name="emergencyPhone"
                label="Their phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={d?.emergencyPhone ? displayPhone(d.emergencyPhone) : ""}
                max={30}
              />
            </div>
          </fieldset>
          <div className={styles.actions}>
            <SaveButton>Save details</SaveButton>
            <ButtonLink href="/app/profile" variant="ghost">
              Cancel
            </ButtonLink>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
