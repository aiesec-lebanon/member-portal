import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { requireActor } from "@/lib/auth/server";
import { recognisable, recognitionWall } from "@/lib/data/recognition";
import { VALUES } from "@/lib/engagement/values";

import { first } from "../people/shared";
import s from "../engagement.module.css";
import { recogniseAction } from "./actions";
import { Wall } from "./Wall";

export const metadata: Metadata = { title: "Recognition" };

const pick = { value: "", label: "Pick someone" };
const people = (g: { people: { id: number; fullName: string }[] }) => g.people.map((p) => ({ value: String(p.id), label: p.fullName }));

export default async function RecognitionPage(props: PageProps<"/app/recognition">) {
  const actor = await requireActor();
  if (actor.standing !== "current") notFound();
  const params = await props.searchParams;
  const [groups, wall] = await Promise.all([recognisable(actor), recognitionWall(actor)]);
  const to = first(params.to) ?? "";
  const picked = groups.some((g) => g.people.some((p) => String(p.id) === to)) ? to : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Recognition</h1>
          <p className="t-muted">Thank someone for something they did, and say which AIESEC value it showed.</p>
        </div>
      </div>

      {first(params.sent) && (
        <div className="alert alert-info" role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Recognition sent. Their committee sees it here and on their profile.</p>
        </div>
      )}

      <div className={s.layout}>
        <section className="card" aria-labelledby="recent">
          <div className="card-head">
            <h2 id="recent">Recent</h2>
          </div>
          <Wall items={wall} empty="No recognition yet. Be the first to thank someone." />
        </section>

        <section className="card" aria-labelledby="give">
          <div className="card-head">
            <h2 id="give">Recognise someone</h2>
          </div>
          <ActionForm action={recogniseAction} className={s.body}>
            <SelectField
              name="receiverId"
              label="Who"
              value={picked}
              options={groups.length === 1 ? [pick, ...people(groups[0])] : [pick]}
              groups={groups.length > 1 ? groups.map((g) => ({ label: g.label, options: people(g) })) : []}
            />
            <SelectField name="value" label="Value it showed" value="" options={[{ value: "", label: "Pick a value" }, ...Object.entries(VALUES).map(([value, label]) => ({ value, label }))]} />
            <TextField name="message" label="What they did" hint="Their committee sees it." long max={300} required value="" />
            <div>
              <SaveButton>Send</SaveButton>
            </div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
