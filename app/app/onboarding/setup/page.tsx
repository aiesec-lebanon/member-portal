import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { onboardingOffices } from "@/lib/data/onboarding";
import { getJourneySetup } from "@/lib/data/onboarding-setup";
import { FOR_WHOM, type KINDS } from "@/lib/onboarding/defaults";

import { first, toInt } from "../../people/shared";
import { addSetupTaskAction, moveSetupTaskAction, removeSetupTaskAction, saveSetupTaskAction } from "../actions";
import s from "../onboarding.module.css";

export const metadata: Metadata = { title: "Onboarding checklists" };

type JourneyKind = keyof typeof KINDS;
type Setup = Awaited<ReturnType<typeof getJourneySetup>>;
type SetupTask = Setup["tasks"]["ONBOARDING"][number];

const WHO = Object.entries(FOR_WHOM).map(([value, label]) => ({ value, label: value === "MEMBER" ? "The member" : label }));

function Fields({ task, kind }: { task?: SetupTask; kind: JourneyKind }) {
  return (
    <>
      <TextField name="title" label="Task" max={120} required value={task?.title ?? ""} />
      <TextField name="details" label="Details" hint="Optional." max={500} value={task?.details ?? ""} />
      <TextField name="link" label="Link" hint="Optional. A web address, or a portal page such as /app/profile/details." max={500} value={task?.link ?? ""} />
      <div className={s.setupRow}>
        <SelectField name="forWhom" label="Who does it" value={task?.forWhom ?? "MEMBER"} options={WHO} />
        <TextField
          name="dueDays"
          label={kind === "ONBOARDING" ? "Days after starting" : "Days after leaving"}
          inputMode="numeric"
          max={3}
          value={String(task?.dueDays ?? 7)}
        />
      </div>
    </>
  );
}

function Checklist({ setup, kind }: { setup: Setup; kind: JourneyKind }) {
  const tasks = setup.tasks[kind];
  const heading = kind === "ONBOARDING" ? "Newcomers" : "Leavers";
  return (
    <section className="card card-pad" aria-labelledby={kind}>
      <h2 className="t-h3" id={kind}>
        {heading}
      </h2>
      <p className={`t-sm t-muted ${s.note}`}>
        {kind === "ONBOARDING"
          ? "Opens when someone's first role starts in EXPA."
          : "Opens the day after someone's last role ends in EXPA. The exit survey and handover are always there."}
      </p>
      <ol className={s.setupList}>
        {tasks.map((t, i) => (
          <li key={t.id} className={s.setupItem}>
            <details>
              <summary>
                <strong>{t.title}</strong>
                <span>
                  {t.forWhom === "MXP" ? "MXP team" : "The member"}, day {t.dueDays}
                </span>
              </summary>
              <ActionForm action={saveSetupTaskAction.bind(null, t.id)} className={s.setupForm}>
                <Fields task={t} kind={kind} />
                <div>
                  <SaveButton>Save</SaveButton>
                </div>
              </ActionForm>
            </details>
            <div className={s.setupTools}>
              <form action={moveSetupTaskAction.bind(null, t.id, "up")}>
                <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} disabled={i === 0} aria-label={`Move ${t.title} up`}>
                  <ArrowUp className="ic" aria-hidden />
                </button>
              </form>
              <form action={moveSetupTaskAction.bind(null, t.id, "down")}>
                <button
                  type="submit"
                  className={buttonClass({ variant: "ghost", size: "sm", icon: true })}
                  disabled={i === tasks.length - 1}
                  aria-label={`Move ${t.title} down`}
                >
                  <ArrowDown className="ic" aria-hidden />
                </button>
              </form>
              {tasks.length > 1 && (
                <form action={removeSetupTaskAction.bind(null, t.id)}>
                  <button type="submit" className={buttonClass({ variant: "ghost", size: "sm", icon: true })} aria-label={`Remove ${t.title}`}>
                    <Trash2 className="ic" aria-hidden />
                  </button>
                </form>
              )}
            </div>
          </li>
        ))}
        <li className={`${s.setupItem} ${s.setupAdd}`}>
          <details>
            <summary>
              <strong>
                <Plus className="ic" aria-hidden />
                Add a task
              </strong>
            </summary>
            <ActionForm action={addSetupTaskAction.bind(null, setup.office.id, kind)} className={s.setupForm}>
              <Fields kind={kind} />
              <div>
                <button type="submit" className={buttonClass({ variant: "secondary" })}>
                  Add
                </button>
              </div>
            </ActionForm>
          </details>
        </li>
      </ol>
    </section>
  );
}

export default async function OnboardingSetupPage(props: PageProps<"/app/onboarding/setup">) {
  const actor = await requireActor();
  const offices = await onboardingOffices(actor, "onboard.setup");
  if (offices.length === 0) notFound();
  const lc = toInt(first((await props.searchParams).lc));
  const officeId = offices.find((o) => o.id === lc)?.id ?? offices[0].id;
  const setup = await getJourneySetup(actor, officeId);
  const href = (id: number) => `/app/onboarding/setup?lc=${id}`;

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={`/app/onboarding?lc=${officeId}`}>Onboarding</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Checklists</span>
          </nav>
          <h1 className="t-title">Checklists</h1>
          <p className="t-muted">Changes apply to checklists that open from now on.</p>
        </div>
        {offices.length > 1 && <SelectNav label="Committee" value={href(officeId)} options={offices.map((o) => ({ href: href(o.id), label: o.label }))} />}
      </div>
      <div className={s.setupGrid}>
        <Checklist setup={setup} kind="ONBOARDING" />
        <Checklist setup={setup} kind="OFFBOARDING" />
      </div>
    </>
  );
}
