import { ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";

import { ActionForm, ChoiceField, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import type { Actor } from "@/lib/access/policy";
import { type GrowthAccess, goalsFor } from "@/lib/data/growth";
import { learningRecord } from "@/lib/data/learning";
import { personReviews, type Stage } from "@/lib/data/reviews";
import { myPlan, personPlan, planFunctions } from "@/lib/data/talent";
import { dayMonthUtc, functionName, shortDate, termOf } from "@/lib/format";
import type { GoalStatus } from "@/lib/generated/prisma/enums";
import { termDays } from "@/lib/growth/rules";
import { AIMS, GOAL_STATUS, LEARNING_KIND, MAX_GOALS, REVIEW_KIND } from "@/lib/growth/values";

import { addGoalAction, addLearningAction, deleteGoalAction, deleteLearningAction, savePlanAction, updateGoalAction } from "./actions";
import s from "./growth.module.css";

export const STATUS_TAG: Record<GoalStatus, string> = {
  NOT_STARTED: "tag-neutral",
  ON_TRACK: "tag-teal",
  AT_RISK: "tag-warning",
  DONE: "tag-success",
  DROPPED: "tag-neutral",
};

export function stageLabel(stage: Stage, self: boolean): string {
  switch (stage) {
    case "none":
      return self ? "Write your part" : "Waiting for both parts";
    case "self":
      return self ? "Waiting for your leader" : "Their part is in";
    case "leader":
      return self ? "Your leader's part is in. Write yours." : "Waiting for their part";
    case "both":
      return "Both parts are in. Talk it through.";
    case "discussed":
      return "Discussed";
  }
}

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

function GoalFields({ status, values }: { status: boolean; values?: { title: string; measure: string | null; dueOn: Date | null; status: GoalStatus; note: string | null } }) {
  const { from } = termDays(termOf(new Date()));
  return (
    <>
      <TextField name="title" label="Goal" value={values?.title ?? ""} max={120} required />
      <TextField name="measure" label="How you'll know it's done" hint="Optional. A number or a result anyone can check." value={values?.measure ?? ""} max={200} />
      <div className={s.row2}>
        <TextField name="dueOn" label="Due" hint="Optional." type="date" min={from} value={day(values?.dueOn ?? null)} />
        {status && (
          <SelectField name="status" label="Status" value={values?.status ?? "NOT_STARTED"} options={Object.entries(GOAL_STATUS).map(([value, label]) => ({ value, label }))} />
        )}
      </div>
      {status && <TextField name="note" label="Note" hint="Optional. Where it stands, or what's in the way." value={values?.note ?? ""} long max={300} />}
    </>
  );
}

export async function Goals({ viewer, personId, name }: { viewer: Actor; personId: number; name: string | null }) {
  const term = termOf(new Date());
  const { goals, canEdit, full } = await goalsFor(viewer, personId, term);
  return (
    <section className="card" aria-labelledby="goals">
      <div className="card-head">
        <h2 id="goals">Goals for {term}</h2>
        <span className="t-sm t-muted">
          {goals.filter((g) => g.status === "DONE").length} of {goals.filter((g) => g.status !== "DROPPED").length} done
        </span>
      </div>
      {goals.length === 0 ? (
        <p className={s.empty}>{name ? `${name} has no goals for this term yet.` : "No goals for this term yet. Set up to 5, with your team leader if you like."}</p>
      ) : (
        <ul className={s.list}>
          {goals.map((g) => (
            <li key={g.id}>
              <div className={s.itemHead}>
                <h3>{g.title}</h3>
                <span className={`tag ${STATUS_TAG[g.status]}`}>{GOAL_STATUS[g.status]}</span>
              </div>
              {g.measure && <p>Done when: {g.measure}</p>}
              {g.note && <p className="t-muted">{g.note}</p>}
              <div className={s.meta}>
                {g.dueOn && <span>Due {dayMonthUtc(g.dueOn)}</span>}
                {g.by && g.byId !== personId && <span>Set by {g.by.fullName}</span>}
              </div>
              {canEdit && (
                <details className={s.edit}>
                  <summary className={buttonClass({ variant: "secondary", size: "sm" })}>Update</summary>
                  <ActionForm action={updateGoalAction.bind(null, g.id)} className={s.editForm}>
                    <GoalFields status values={g} />
                    <div className={s.formEnd}>
                      <SaveButton>Save</SaveButton>
                    </div>
                  </ActionForm>
                  <form action={deleteGoalAction.bind(null, g.id)} className={s.editForm}>
                    <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                      <Trash2 className="ic" aria-hidden />
                      Delete goal
                    </button>
                  </form>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && !full && (
        <div className={s.body}>
          <details className={s.edit}>
            <summary className={buttonClass({ variant: "primary", size: "sm" })}>Add a goal</summary>
            <ActionForm action={addGoalAction.bind(null, personId)} className={s.editForm}>
              <GoalFields status={false} />
              <div className={s.formEnd}>
                <SaveButton>Add goal</SaveButton>
              </div>
            </ActionForm>
          </details>
        </div>
      )}
      {canEdit && full && <p className={s.empty}>That&apos;s {MAX_GOALS} goals, the most for a term.</p>}
    </section>
  );
}

export async function Reviews({ access, personId }: { access: GrowthAccess; personId: number }) {
  const reviews = await personReviews(access, personId);
  return (
    <section className="card" aria-labelledby="reviews">
      <div className="card-head">
        <h2 id="reviews">Reviews</h2>
      </div>
      {reviews.length === 0 ? (
        <p className={s.empty}>
          {access.self ? "None yet. Your team leader, LCVP or LCP starts one at mid-term and at the end of the term." : "None yet. Start one from Reviews."}
        </p>
      ) : (
        <ul className={s.list}>
          {reviews.map((r) => (
            <li key={r.id}>
              <div className={s.itemHead}>
                <h3>
                  <Link href={`/app/reviews/${r.id}`}>
                    {REVIEW_KIND[r.kind]}, {r.term}
                  </Link>
                </h3>
                <span className={`tag ${r.stage === "discussed" ? "tag-success" : "tag-blue"}`}>{stageLabel(r.stage, access.self)}</span>
              </div>
              <div className={s.meta}>
                <span>{r.office}</span>
                <span>Started {shortDate(r.startedAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function Learning({ viewer, personId }: { viewer: Actor; personId: number }) {
  const { added, trainings, canAdd } = await learningRecord(viewer, personId);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className={s.layout}>
      <div className={s.stack}>
        <section className="card" aria-labelledby="added">
          <div className="card-head">
            <h2 id="added">Conferences, courses and workshops</h2>
          </div>
          {added.length === 0 ? (
            <p className={s.empty}>{canAdd ? "Add a conference, course or workshop once you've been." : "Nothing added yet."}</p>
          ) : (
            <ul className={s.list}>
              {added.map((l) => (
                <li key={l.id}>
                  <div className={s.itemHead}>
                    <h3>{l.title}</h3>
                    <span className="tag tag-teal">{LEARNING_KIND[l.kind]}</span>
                  </div>
                  {l.takeaway && <p>{l.takeaway}</p>}
                  <div className={s.meta}>
                    <span>{dayMonthUtc(l.on)}</span>
                    {l.organiser && <span>{l.organiser}</span>}
                    {l.link && (
                      <a href={l.link} target="_blank" rel="noopener noreferrer">
                        Open link <ExternalLink className="ic" aria-hidden />
                      </a>
                    )}
                    {canAdd && (
                      <form action={deleteLearningAction.bind(null, l.id)}>
                        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Delete ${l.title}`} title="Delete">
                          <Trash2 className="ic" aria-hidden />
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="trainings">
          <div className="card-head">
            <h2 id="trainings">Trainings attended</h2>
          </div>
          {trainings.length === 0 ? (
            <p className={s.empty}>Trainings marked present in Meetings show here.</p>
          ) : (
            <ul className={s.list}>
              {trainings.map((m) => (
                <li key={m.id}>
                  <h3>{m.title}</h3>
                  <div className={s.meta}>
                    <span>{shortDate(m.startsAt)}</span>
                    <span>{m.office}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {canAdd && (
        <section className="card" aria-labelledby="add-learning">
          <div className="card-head">
            <h2 id="add-learning">Add learning</h2>
          </div>
          <ActionForm action={addLearningAction} className={s.body}>
            <SelectField name="kind" label="What it was" value="CONFERENCE" options={Object.entries(LEARNING_KIND).map(([value, label]) => ({ value, label }))} />
            <TextField name="title" label="Name" hint="Like LCC Winter 2026 or a Coursera course." value="" max={120} required />
            <TextField name="organiser" label="Run by" hint="Optional." value="" max={120} />
            <TextField name="on" label="When" type="date" value={today} required />
            <TextField name="link" label="Link" hint="Optional. A certificate or the event page." type="url" value="" max={500} />
            <TextField name="takeaway" label="What you took from it" hint="Optional." value="" long max={500} />
            <div>
              <SaveButton>Add</SaveButton>
            </div>
          </ActionForm>
        </section>
      )}
    </div>
  );
}

export async function NextTerm({ viewer, personId, access, name }: { viewer: Actor; personId: number; access: GrowthAccess; name: string | null }) {
  if (!access.self) {
    const plan = await personPlan(viewer, personId, access.talent);
    return (
      <section className="card max-w-3xl" aria-labelledby="next">
        <div className="card-head">
          <h2 id="next">Next term</h2>
        </div>
        {plan ? (
          <div className={s.part}>
            <dl>
              <div>
                <dt>Would like to</dt>
                <dd>
                  {AIMS[plan.aim]}
                  {plan.function && `, ${functionName(plan.function)}`}
                </dd>
              </div>
              {plan.why && (
                <div>
                  <dt>Why</dt>
                  <dd>{plan.why}</dd>
                </div>
              )}
            </dl>
            <p className="t-sm t-muted">Last changed {shortDate(plan.updatedAt)}</p>
          </div>
        ) : (
          <p className={s.empty}>{name} hasn&apos;t said yet.</p>
        )}
      </section>
    );
  }
  const [{ term, plan, canEdit }, functions] = await Promise.all([myPlan(viewer), planFunctions(viewer)]);
  return (
    <section className="card max-w-3xl" aria-labelledby="next">
      <div className="card-head">
        <h2 id="next">Next term, {term}</h2>
      </div>
      {canEdit ? (
        <ActionForm action={savePlanAction} className={s.body}>
          <p className="t-muted">Your LCP and LCVP MXP see this when they plan next term. Change it any time before the term starts.</p>
          <ChoiceField name="aim" label="I'd like to" className="chips" value={plan?.aim} options={Object.entries(AIMS).map(([value, label]) => ({ value, label }))} />
          <SelectField
            name="function"
            label="In which function"
            hint="Optional."
            value={plan?.function ?? ""}
            options={[{ value: "", label: "Any or none" }, ...functions.map((f) => ({ value: f, label: functionName(f) }))]}
          />
          <TextField name="why" label="Why" hint="Optional." value={plan?.why ?? ""} long max={500} />
          <div className={s.formEnd}>
            <SaveButton>Save</SaveButton>
            {plan && <span className="t-sm t-muted">Saved {shortDate(plan.updatedAt)}</span>}
          </div>
        </ActionForm>
      ) : (
        <p className={s.empty}>Plans are for people who hold a role now.</p>
      )}
    </section>
  );
}
