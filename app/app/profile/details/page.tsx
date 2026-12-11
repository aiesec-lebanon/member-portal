import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionForm, ErrorSummary, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { ButtonLink } from "@/components/ui/Button";
import { Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getDetailsEditor } from "@/lib/data/details";
import { displayPhone, OTHER_UNIVERSITY } from "@/lib/people/details";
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

export default async function DetailsPage() {
  const actor = await requireActor();
  const { details: d, universities } = await getDetailsEditor(actor).catch((error: unknown) => {
    if (error instanceof Forbidden) notFound();
    throw error;
  });

  const thisYear = new Date().getUTCFullYear();
  const years = new Set(Array.from({ length: 21 }, (_, i) => thisYear - 12 + i));
  if (d?.graduationYear) years.add(d.graduationYear);
  const university = d?.universityOther ? OTHER_UNIVERSITY : (d?.universityId ?? "");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Your details</h1>
          <p className="sub">All optional. We filled in what EXPA has. Changes here don&apos;t update EXPA.</p>
        </div>
      </div>

      <div className={cn("card", styles.who)}>
        <ShieldCheck className="ic" aria-hidden />
        <p>Seen only by your LCP, the MCP, your team&apos;s VP and the TM and MX VPs.</p>
      </div>

      <section className={cn("card", styles.card)} aria-label="Your details">
        <ActionForm action={saveDetailsAction} className={styles.form}>
          <ErrorSummary title="Some answers need a fix before saving." labels={LABELS} />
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
                hint="Lebanese, or with country code"
                max={30}
              />
              <TextField name="email" label="Email" type="email" autoComplete="email" value={d?.email ?? ""} max={200} />
            </div>
            <div className={styles.pair}>
              <TextField
                name="birthday"
                label="Birthday"
                type="date"
                value={d?.birthday?.toISOString().slice(0, 10) ?? ""}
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
                hint="Expected, if still studying"
                options={[{ value: "", label: "Choose a year" }, ...[...years].sort().map((y) => ({ value: String(y), label: String(y) }))]}
              />
            </div>
            <div className={cn(styles.pair, styles.other)}>
              <TextField name="universityOther" label="University name" value={d?.universityOther ?? ""} max={120} />
            </div>
            <div className={styles.pair}>
              <TextField name="fieldOfStudy" label="Field of study" value={d?.fieldOfStudy ?? ""} max={100} />
            </div>
          </fieldset>
          <fieldset>
            <legend>Emergency contact</legend>
            <p className={styles.note}>Who we call if something happens at an AIESEC event. Let them know. Only presidents and TM and MX VPs see it.</p>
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
