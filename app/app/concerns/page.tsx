import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";

import { ActionForm, CheckField, ChoiceField, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { requireActor } from "@/lib/auth/server";
import { CASE_KINDS, SENT_STATUS } from "@/lib/compliance/values";
import { concernDestinations, myConcerns } from "@/lib/data/cases";
import { officeLabel, shortDate } from "@/lib/format";

import { first } from "../people/shared";
import s from "../compliance.module.css";
import { raiseConcernAction } from "./actions";

export const metadata: Metadata = { title: "Raise a concern" };

const STATUS_TAG = { OPEN: "tag-blue", ACTIVE: "tag-warning", CLOSED: "tag-neutral" } as const;
const KINDS = [{ value: "", label: "Pick one" }, ...Object.entries(CASE_KINDS).map(([value, label]) => ({ value, label }))];

export default async function ConcernsPage(props: PageProps<"/app/concerns">) {
  const actor = await requireActor();
  const [destinations, sent, params] = await Promise.all([concernDestinations(actor), myConcerns(actor), props.searchParams]);
  const just = first(params.sent);
  const options = destinations.map((o) => ({ value: String(o.id), label: o.kind === "MC" ? "The MC only" : o.label }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Raise a concern</h1>
          <p className="t-muted">Something about how people are treated, safety, money or personal data that worries you. Only the people who handle cases read it.</p>
        </div>
      </div>
      <div className={s.layout}>
        <div className={s.stack}>
          {just && (
            <div className="alert alert-success" role="status">
              <CircleCheck className="ic" aria-hidden />
              <p>{just === "anonymous" ? "Sent anonymously. Nobody can tell it came from you, so you won't get updates." : "Sent. You'll see below when someone is handling it."}</p>
            </div>
          )}
          <section className="card" aria-labelledby="concern">
            <div className="card-head">
              <h2 id="concern">Your concern</h2>
            </div>
            <ActionForm action={raiseConcernAction} className={s.body}>
              <SelectField name="kind" label="What it's about" value="" options={KINDS} />
              <TextField name="what" label="What happened" hint="What you saw or heard, where, and anything that helps us understand it." value="" long max={3000} required />
              <TextField name="happenedOn" label="When it happened" hint="Optional." type="date" value="" />
              <TextField name="involved" label="Who was involved" hint="Optional. Names or roles." value="" max={300} />
              <ChoiceField name="officeId" label="Who it goes to" hint="Pick the MC if it's about someone on your LC board." value={options.length === 1 ? options[0].value : undefined} options={options} />
              <div>
                <CheckField name="anonymous" label="Send it anonymously" checked={false} />
                <p className={s.note}>Your name isn&apos;t kept with it, so nobody can ask you more or tell you what happened.</p>
              </div>
              <div>
                <SaveButton>Send concern</SaveButton>
              </div>
            </ActionForm>
          </section>
          <p className={s.note}>If someone is in danger right now, call the police on 112 or the Red Cross on 140.</p>
        </div>
        <section className="card" aria-labelledby="yours">
          <div className="card-head">
            <h2 id="yours">Your concerns</h2>
          </div>
          {sent.length === 0 ? (
            <p className={s.empty}>Concerns you send with your name show here, with how far they got.</p>
          ) : (
            <ul className={s.list}>
              {sent.map((c) => (
                <li key={c.id}>
                  <div className={s.itemHead}>
                    <h3>{CASE_KINDS[c.kind]}</h3>
                    <span className={`tag ${STATUS_TAG[c.status]}`}>{SENT_STATUS[c.status]}</span>
                  </div>
                  <p className={s.clamp}>{c.what}</p>
                  <span className="t-sm t-muted">
                    {c.office.kind === "MC" ? "The MC" : officeLabel(c.office)}, {shortDate(c.raisedOn)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
