import { ArrowDown, ArrowUp, ChevronRight, Lock, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { can, Forbidden } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { recruitingOffices } from "@/lib/data/recruitment/board";
import { getSetup } from "@/lib/data/recruitment/setup";
import { PLACEHOLDERS } from "@/lib/recruitment/defaults";

import { first, toInt } from "../../people/shared";
import {
  addCriterionAction,
  addStepAction,
  moveCriterionAction,
  moveStepAction,
  removeCriterionAction,
  removeStepAction,
  renameCriterionAction,
  renameStepAction,
  saveEmailAction,
  saveTaskAction,
} from "../actions";
import s from "../recruitment.module.css";
import { EmailForm, NameForm, TaskForm } from "./forms";

export const metadata: Metadata = { title: "Recruitment setup" };

type Setup = Awaited<ReturnType<typeof getSetup>>;

function Fixed({ label }: { label: string }) {
  return (
    <li className={s.fixed}>
      <Lock className="ic" aria-label="Fixed" />
      <strong>{label}</strong>
    </li>
  );
}

function MoveButtons({ up, down, label }: { up?: () => Promise<void>; down?: () => Promise<void>; label: string }) {
  return (
    <span className={s.rowTools}>
      <form action={up}>
        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} disabled={!up} aria-label={`Move ${label} up`}>
          <ArrowUp className="ic" aria-hidden />
        </button>
      </form>
      <form action={down}>
        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} disabled={!down} aria-label={`Move ${label} down`}>
          <ArrowDown className="ic" aria-hidden />
        </button>
      </form>
    </span>
  );
}

function Steps({ setup }: { setup: Setup }) {
  const middle = setup.steps.filter((st) => st.kind === "TASK" || st.kind === "STEP");
  const officeId = setup.office.id;
  return (
    <div className={s.setupGrid}>
      <section className="card card-pad" data-tour="steps">
        <h2 className="t-h3">Steps</h2>
        <ol className={s.stepList}>
          <Fixed label="Applied" />
          {middle.map((st, i) => {
            const moves = (
              <MoveButtons
                label={st.name}
                up={i > 0 ? moveStepAction.bind(null, st.id, "up") : undefined}
                down={i < middle.length - 1 ? moveStepAction.bind(null, st.id, "down") : undefined}
              />
            );
            if (st.kind === "TASK") {
              return (
                <li key={st.id}>
                  <TaskForm action={saveTaskAction.bind(null, officeId)} enabled={st.enabled} task={st.task ?? ""} dueDays={st.dueDays} />
                  {moves}
                </li>
              );
            }
            return (
              <li key={st.id}>
                <NameForm action={renameStepAction.bind(null, st.id)} value={st.name} label={st.name} />
                {moves}
                {st.applicants === 0 ? (
                  <ActionForm action={removeStepAction.bind(null, st.id)}>
                    <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Remove ${st.name}`}>
                      <Trash2 className="ic" aria-hidden />
                    </button>
                  </ActionForm>
                ) : (
                  <span className="t-sm t-muted" title="Move them on before removing this step">
                    {st.applicants} in it
                  </span>
                )}
              </li>
            );
          })}
          <li className={s.add}>
            <NameForm action={addStepAction.bind(null, officeId)} value="" label="New step" add />
          </li>
          <Fixed label="Decision" />
        </ol>
        <p className={s.outcomes}>
          Then <span className="tag tag-success">Joined</span> <span className="tag tag-neutral">Not selected</span> <span className="tag tag-neutral">Withdrew</span>
        </p>
      </section>
      <section className="card card-pad" data-tour="criteria">
        <div className={s.rowBetween}>
          <h2 className="t-h3">Interview criteria</h2>
          <span className="t-sm t-muted">Scored 1 to 4</span>
        </div>
        <ol className={s.stepList}>
          {setup.criteria.map((c, i) => (
            <li key={c.id}>
              <NameForm action={renameCriterionAction.bind(null, c.id)} value={c.name} label={c.name} />
              <MoveButtons
                label={c.name}
                up={i > 0 ? moveCriterionAction.bind(null, c.id, "up") : undefined}
                down={i < setup.criteria.length - 1 ? moveCriterionAction.bind(null, c.id, "down") : undefined}
              />
              <form action={removeCriterionAction.bind(null, c.id)}>
                <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Remove ${c.name}`}>
                  <Trash2 className="ic" aria-hidden />
                </button>
              </form>
            </li>
          ))}
          <li className={s.add}>
            <NameForm action={addCriterionAction.bind(null, officeId)} value="" label="New criterion" add />
          </li>
        </ol>
      </section>
    </div>
  );
}

function Emails({ setup, kind }: { setup: Setup; kind: string | undefined }) {
  const current = setup.emails.find((e) => e.kind === kind) ?? setup.emails[0];
  return (
    <div className={s.emailGrid}>
      <ul className={s.templateList}>
        {setup.emails.map((e) => (
          <li key={e.kind} aria-current={e.kind === current.kind ? "true" : undefined}>
            <Link href={`/app/recruitment/setup?lc=${setup.office.id}&tab=emails&t=${e.kind}`}>{e.label}</Link>
          </li>
        ))}
      </ul>
      <section className="card card-pad">
        <EmailForm key={current.kind} action={saveEmailAction.bind(null, setup.office.id, current.kind)} subject={current.subject} body={current.body} />
        <p className={s.chips} aria-label="You can use">
          {PLACEHOLDERS.map((p) => (
            <span key={p} className="chip">{`{${p}}`}</span>
          ))}
        </p>
      </section>
    </div>
  );
}

export default async function SetupPage(props: PageProps<"/app/recruitment/setup">) {
  const actor = await requireActor();
  const params = await props.searchParams;
  const offices = (await recruitingOffices(actor)).filter((o) => can(actor, { action: "recruit.setup", officeId: o.id }));
  const office = offices.find((o) => o.id === toInt(first(params.lc))) ?? offices[0];
  if (!office) notFound();
  let setup: Setup;
  try {
    setup = await getSetup(actor, office.id);
  } catch (error) {
    if (error instanceof Forbidden) notFound();
    throw error;
  }
  const tab = first(params.tab) === "emails" ? "emails" : "steps";
  const base = `/app/recruitment/setup?lc=${office.id}`;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href={`/app/recruitment?lc=${office.id}`}>Recruitment</Link>
        <ChevronRight className="ic" aria-hidden />
        <span>Setup</span>
      </nav>
      <div className="page-head">
        <h1 className="t-title">Setup for {setup.office.label}</h1>
      </div>
      <nav className="tabs" aria-label="Setup">
        <Link href={base} aria-current={tab === "steps" ? "page" : undefined}>
          Steps and criteria
        </Link>
        <Link href={`${base}&tab=emails`} aria-current={tab === "emails" ? "page" : undefined}>
          Emails
        </Link>
      </nav>
      {tab === "emails" ? <Emails setup={setup} kind={first(params.t)} /> : <Steps setup={setup} />}
    </>
  );
}
