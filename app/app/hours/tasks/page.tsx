import { CircleCheck, SquareArrowOutUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActionForm, SaveButton, TextField } from "@/components/app/forms";
import { requireActor } from "@/lib/auth/server";
import { MAX_HOURS, taskUrl } from "@/lib/clickup/rules";
import { type LeadTask, tasksForHours } from "@/lib/data/clickup";
import { dayMonthUtc } from "@/lib/format";
import { cn } from "@/lib/utils";

import { first } from "../../people/shared";
import { setHoursAction } from "../actions";
import s from "./tasks.module.css";

export const metadata: Metadata = { title: "Set hours" };

const hours = (minutes: number) => String(Math.round((minutes / 60) * 100) / 100);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Row({ t }: { t: LeadTask }) {
  const field = `h:${t.taskId}:${t.userId}`;
  const own = t.minutes !== null && !t.fromClickUp;
  return (
    <tr>
      <td>
        <a href={taskUrl(t.taskId)} target="_blank" rel="noopener noreferrer" className={s.task}>
          {t.name}
          <SquareArrowOutUpRight className="ic" aria-hidden />
          <span className="sr-only"> (opens ClickUp)</span>
        </a>
        {t.list && <span className={s.muted}>{t.list}</span>}
      </td>
      <td className={s.nowrap}>{t.person.fullName}</td>
      <td className={s.nowrap}>
        {t.doneOn ? (
          <span className="tag tag-success">Delivered {dayMonthUtc(t.doneOn)}</span>
        ) : (
          <>
            {capital(t.status)}
            {t.dueOn && <span className={s.muted}>Due {dayMonthUtc(t.dueOn)}</span>}
          </>
        )}
      </td>
      <td className={s.hours}>
        <TextField
          name={field}
          label={`Hours for ${t.person.fullName}, ${t.name}`}
          hideLabel
          type="number"
          inputMode="decimal"
          step="0.25"
          min="0.25"
          value={own ? hours(t.minutes!) : ""}
          placeholder={t.fromClickUp ? hours(t.minutes!) : undefined}
          hint={t.fromClickUp ? "ClickUp's estimate" : t.setBy && own ? `Set by ${t.setBy}` : undefined}
        />
      </td>
    </tr>
  );
}

export default async function SetHoursPage(props: PageProps<"/app/hours/tasks">) {
  const actor = await requireActor();
  const [{ missing, set }, params] = await Promise.all([tasksForHours(actor), props.searchParams]);
  const show = first(params.show) === "set" ? "set" : "missing";
  const rows = show === "set" ? set : missing;
  const saved = Number(first(params.saved));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Set hours</h1>
          <p className="t-muted">
            Your team&apos;s ClickUp tasks for this term. Hours count once a task is delivered. Leave a field blank to use ClickUp&apos;s estimate when it has one.
          </p>
        </div>
      </div>

      <nav className={cn("tabs", s.tabs)} aria-label="Tasks">
        <Link href="/app/hours/tasks" aria-current={show === "missing" ? "page" : undefined}>
          Need hours <span className={s.n}>{missing.length}</span>
        </Link>
        <Link href="/app/hours/tasks?show=set" aria-current={show === "set" ? "page" : undefined}>
          Hours set <span className={s.n}>{set.length}</span>
        </Link>
      </nav>

      {Number.isInteger(saved) && params.saved !== undefined && (
        <div className={cn("alert alert-success", s.alert)} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>{saved === 0 ? "Nothing changed." : `Saved hours for ${saved} ${saved === 1 ? "task" : "tasks"}.`}</p>
        </div>
      )}

      <section className={cn("card", s.card)} aria-label={show === "set" ? "Hours set" : "Need hours"}>
        {rows.length === 0 ? (
          <p className={s.empty}>{show === "set" ? "No hours set yet this term." : "No tasks need hours. Delivered tasks show up here after the next ClickUp sync."}</p>
        ) : (
          <ActionForm action={setHoursAction.bind(null, show)}>
            <div className={s.scroll}>
              <table className={cn("data-table", s.table)}>
                <thead>
                  <tr>
                    <th scope="col">Task</th>
                    <th scope="col">Member</th>
                    <th scope="col">Status</th>
                    <th scope="col" className={s.hoursHead}>
                      Hours
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <Row key={`${t.taskId}:${t.userId}`} t={t} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className={s.foot}>
              <SaveButton>Save hours</SaveButton>
              <span className={s.muted}>Quarter hours, up to {MAX_HOURS} per task.</span>
            </div>
          </ActionForm>
        )}
      </section>
    </>
  );
}
