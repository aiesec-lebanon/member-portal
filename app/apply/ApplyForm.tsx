"use client";

import { Check, CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { CheckField, ErrorSummary, FormStateProvider, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

import { type Sent, submitApplication } from "./actions";
import styles from "./apply.module.css";

const LABELS = { name: "Full name", email: "Email", phone: "Phone", university: "University", birthday: "Date of birth" };

type Props = {
  universities: { value: string; label: string }[];
  round: string;
  steps: { title: string; text: string }[];
  contactEmail: string;
};

export function ApplyForm({ universities, round, steps, contactEmail }: Props) {
  const [state, action] = useActionState(submitApplication, null);
  const sent = state && "sent" in state ? state.sent : null;
  const formState = state && !("sent" in state) ? state : null;

  if (sent) return <Done sent={sent} steps={steps} contactEmail={contactEmail} />;

  return (
    <section className={cn("card", styles.formCard)} aria-labelledby="apply-title">
      <h1 id="apply-title" className="t-title">
        Apply to join
      </h1>
      <p className={styles.round}>
        {round && `${round} `}All fields are required unless marked optional.
      </p>
      {universities.length === 0 ? (
        <div className="alert alert-danger" role="alert">
          <CircleAlert className="ic" aria-hidden />
          <p>
            Applications can&apos;t be sent from this page right now. Write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a> and we will
            help you apply.
          </p>
        </div>
      ) : (
        <form action={action} noValidate>
          <FormStateProvider state={formState}>
            <ErrorSummary title="We could not send your application." labels={LABELS} />
            <div className={styles.formGrid}>
              <TextField name="name" label={LABELS.name} autoComplete="name" max={100} required value="" />
              <TextField name="email" label={LABELS.email} type="email" autoComplete="email" max={200} required value="" />
              <TextField name="phone" label={LABELS.phone} type="tel" autoComplete="tel" placeholder="+961 3 123 456" max={25} required value="" />
              <SelectField
                name="university"
                label={LABELS.university}
                required
                value=""
                options={[{ value: "", label: "Choose your university" }, ...universities]}
              />
              <TextField
                name="birthday"
                label={LABELS.birthday}
                hint="Used for member activities, such as birthday wishes."
                inputMode="numeric"
                autoComplete="bday"
                placeholder="DD / MM / YYYY"
                max={20}
                required
                value=""
              />
              <input className={styles.hp} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            </div>
            <div className={styles.consent}>
              <CheckField
                name="keepForNextRound"
                checked={false}
                label={
                  <>
                    Keep my details for the next recruitment round if I am not selected this time, for up to 12 months.{" "}
                    <span className="t-muted">Optional.</span>
                  </>
                }
              />
              <p className={styles.notice}>
                AIESEC in Lebanon uses your details to process your application and contact you about it. Read the{" "}
                <Link href="/privacy">privacy notice</Link>.
              </p>
            </div>
            <div className={styles.submit}>
              <SaveButton size="lg">Send application</SaveButton>
              <span>Takes about five minutes</span>
            </div>
          </FormStateProvider>
        </form>
      )}
    </section>
  );
}

function Done({ sent, steps, contactEmail }: { sent: Sent; steps: Props["steps"]; contactEmail: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className={cn("card", styles.done)} aria-labelledby="done-title">
      <p className={styles.ok}>
        <CircleCheck className="ic" aria-hidden />
        Received on {sent.at}
      </p>
      <h1 id="done-title" className="t-title" tabIndex={-1} ref={heading}>
        Application sent
      </h1>
      <p className="t-lead">
        Thank you, {sent.firstName}. Your application has reached {sent.committee}.
      </p>
      <dl className={styles.sum}>
        <dt>University</dt>
        <dd>{sent.university}</dd>
        <dt>Kept after the round</dt>
        <dd>{sent.keep ? "Yes, for up to 12 months" : "No, deleted 3 months after the round ends"}</dd>
      </dl>
      <ol className={styles.steps}>
        <li className={styles.isDone}>
          <span className={styles.dot}>
            <Check className="ic" aria-hidden />
          </span>
          <div>
            <h3>Application received</h3>
            <p>It is with the talent team at {sent.committee}.</p>
          </div>
        </li>
        {steps.map((step) => (
          <li key={step.title}>
            <span className={styles.dot} />
            <div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className={styles.help}>
        Haven&apos;t heard from us? Check your spam folder, then write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>
      <div className={styles.doneActions}>
        <ButtonLink href="/">Back to home</ButtonLink>
        <ButtonLink href="/#faq" variant="secondary">
          Read common questions
        </ButtonLink>
      </div>
    </section>
  );
}
