import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionForm, ErrorSummary, SaveButton, TextField } from "@/components/app/forms";
import { SelectNav } from "@/components/app/SelectNav";
import { ButtonLink } from "@/components/ui/Button";
import { METRICS } from "@/lib/analytics/targets";
import { requireActor } from "@/lib/auth/server";
import { editableTerms, reportOffices, reportTargets } from "@/lib/data/reports";

import { first, toInt } from "../../people/shared";
import { saveTargetsAction } from "../actions";
import s from "../reports.module.css";

export const metadata: Metadata = { title: "Set targets" };

const HINTS = { count: undefined, percent: "Percent, 0 to 100.", hours: "Hours, such as 12.5." } as const;

export default async function TargetsPage(props: PageProps<"/app/reports/targets">) {
  const actor = await requireActor();
  const offices = await reportOffices(actor, "report.targets");
  if (offices.length === 0) notFound();
  const params = await props.searchParams;
  const terms = editableTerms(new Date());
  const lc = toInt(first(params.lc));
  const office = offices.find((o) => o.id === lc) ?? offices.find((o) => actor.grants.some((g) => g.officeId === o.id)) ?? offices[0];
  const term = terms.find((t) => t === first(params.term)) ?? terms[0];
  const set = (await reportTargets(actor, office.id, term))!;
  const href = (officeId: number, t: string) => `/app/reports/targets?lc=${officeId}&term=${t}`;
  const saved = first(params.saved) === "1";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Set targets</h1>
          <p className="t-muted">
            For {office.label} in {term}. The report shows each target and whether it&apos;s met.
          </p>
        </div>
        <div className={s.filters}>
          {offices.length > 1 && <SelectNav label="Committee" value={href(office.id, term)} options={offices.map((o) => ({ href: href(o.id, term), label: o.label }))} />}
          <SelectNav label="Term" value={href(office.id, term)} options={terms.map((t, i) => ({ href: href(office.id, t), label: i === 0 ? `${t}, this term` : `${t}, next term` }))} />
        </div>
      </div>
      <section className="card max-w-3xl" aria-labelledby="targets">
        <div className="card-head">
          <h2 id="targets">Targets for {term}</h2>
        </div>
        <ActionForm key={`${office.id}-${term}`} action={saveTargetsAction.bind(null, office.id, term)} className={s.targets}>
          {saved && (
            <div className="alert alert-success" role="status">
              <CircleCheck className="ic" aria-hidden />
              <p>Saved. They show on the report once {term} starts.</p>
            </div>
          )}
          <ErrorSummary title="Targets not saved." labels={Object.fromEntries(METRICS.map((m) => [m.key, m.label]))} />
          <p className="t-muted">Leave a box empty for no target.</p>
          <div className={s.targetFields}>
            {METRICS.map((m) => (
              <TextField
                key={m.key}
                name={m.key}
                label={m.label}
                hint={HINTS[m.unit]}
                type="number"
                inputMode={m.unit === "hours" ? "decimal" : "numeric"}
                min="0"
                step={m.unit === "hours" ? "0.1" : "1"}
                value={set.targets[m.key]?.toString() ?? ""}
              />
            ))}
          </div>
          <div className={s.formEnd}>
            <SaveButton>Save targets</SaveButton>
            {terms[0] === term && (
              <ButtonLink variant="ghost" href={`/app/reports?lc=${office.id}&term=${term}`}>
                Back to the report
              </ButtonLink>
            )}
          </div>
        </ActionForm>
      </section>
    </>
  );
}
