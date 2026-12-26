import { Download, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import { formatValue } from "@/lib/analytics/format";
import { requireActor } from "@/lib/auth/server";
import { lcsTable, reportTerms, seesEveryCommittee } from "@/lib/data/reports";

import { first } from "../../people/shared";
import { Nothing, ReportTabs } from "../parts";
import s from "../reports.module.css";
import { COLUMNS } from "./columns";

export const metadata: Metadata = { title: "All LCs" };

export default async function LcsPage(props: PageProps<"/app/reports/lcs">) {
  const actor = await requireActor();
  if (!seesEveryCommittee(actor)) notFound();
  const now = new Date();
  const terms = reportTerms(now);
  const asked = first((await props.searchParams).term);
  const term = terms.find((t) => t === asked) ?? terms[0];
  const table = (await lcsTable(actor, term, now))!;
  const cell = (unit: (typeof COLUMNS)[number]["unit"], value: number | null) => (value === null ? <Nothing /> : formatValue(unit, value));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Reports</h1>
          <p className="t-muted">
            Every LC in {term}
            {term === terms[0] ? " so far." : "."}
          </p>
        </div>
        <div className={s.filters}>
          <SelectNav label="Term" value={`/app/reports/lcs?term=${term}`} options={terms.map((t) => ({ href: `/app/reports/lcs?term=${t}`, label: t === terms[0] ? `${t}, this term` : t }))} />
          <a className={buttonClass({ variant: "secondary" })} href={`/app/reports/lcs/csv?term=${term}`} download>
            <Download className="ic" aria-hidden />
            Download CSV
          </a>
        </div>
      </div>
      <ReportTabs current="/app/reports/lcs" term={term} />
      <div className={s.page}>
        {table.optedOut > 0 && (
          <div className={`alert alert-info ${s.note}`}>
            <Info className="ic" aria-hidden />
            <p>{table.optedOut === 1 ? "1 person" : `${table.optedOut} people`} opted out of statistics in EXPA, so the figures leave them out.</p>
          </div>
        )}
        <div className="card">
          {table.rows.length === 0 ? (
            <p className={s.body}>No LCs yet.</p>
          ) : (
            <div className={s.lcsScroll}>
              <table className={s.lcs}>
                <caption className="sr-only">Every LC in {term}</caption>
                <thead>
                  <tr>
                    <th scope="col">LC</th>
                    {COLUMNS.map((c) => (
                      <th key={c.key} scope="col">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">
                        <Link href={`/app/reports?lc=${r.id}&term=${term}`}>{r.label}</Link>
                      </th>
                      {COLUMNS.map((c) => (
                        <td key={c.key}>{cell(c.unit, r[c.key])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">All LCs</th>
                    {COLUMNS.map((c) => (
                      <td key={c.key}>{cell(c.unit, table.total[c.key])}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
