import { ChevronRight, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { myAway } from "@/lib/data/away";
import { beirutDay, dayMonthUtc } from "@/lib/format";
import { REASONS } from "@/lib/meetings/defaults";

import { addAwayAction, deleteAwayAction } from "../meetings/actions";
import s from "../meetings/meetings.module.css";

export const metadata: Metadata = { title: "Away days" };

export default async function AwayPage() {
  const actor = await requireActor();
  const away = await myAway(actor);
  const today = beirutDay(new Date()).toISOString().slice(0, 10);

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/meetings">Meetings</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Away days</span>
          </nav>
          <h1 className="t-title">Away days</h1>
          <p className="t-muted">Exams, travel or a break. Your leaders see the dates and reason when they plan meetings and take attendance.</p>
        </div>
      </div>

      <div className={s.hoursGrid}>
        <section className="card" aria-labelledby="coming">
          <div className="card-head">
            <h2 id="coming">Coming up</h2>
          </div>
          {away.length === 0 ? (
            <p className={s.empty}>You haven&apos;t said you&apos;ll be away.</p>
          ) : (
            <ul className={s.entries}>
              {away.map((a) => (
                <li key={a.id}>
                  <div>
                    <strong>
                      {dayMonthUtc(a.startsOn)}
                      {a.endsOn.getTime() !== a.startsOn.getTime() && ` to ${dayMonthUtc(a.endsOn)}`}
                    </strong>
                    <span>
                      {REASONS[a.reason]}
                      {a.note && `. ${a.note}`}
                    </span>
                  </div>
                  <form action={deleteAwayAction.bind(null, a.id)}>
                    <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Delete: away from ${dayMonthUtc(a.startsOn)}`} title="Delete">
                      <Trash2 className="ic" aria-hidden />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="add">
          <div className="card-head">
            <h2 id="add">Add away days</h2>
          </div>
          <ActionForm action={addAwayAction} className={s.cardBody}>
            <div className={s.row2}>
              <TextField name="startsOn" label="From" type="date" required value={today} />
              <TextField name="endsOn" label="To" type="date" required value={today} />
            </div>
            <SelectField name="reason" label="Reason" value="EXAMS" options={Object.entries(REASONS).map(([value, label]) => ({ value, label }))} />
            <TextField name="note" label="Note" hint="Optional. Your leaders see it." max={200} value="" />
            <div>
              <SaveButton>Add</SaveButton>
            </div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
