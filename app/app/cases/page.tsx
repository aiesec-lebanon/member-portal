import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { CASE_KINDS } from "@/lib/compliance/values";
import { handlesCases } from "@/lib/compliance/rules";
import { caseCounts, listCases } from "@/lib/data/cases";
import { shortDate } from "@/lib/format";

import { first } from "../people/shared";
import s from "../compliance.module.css";

export const metadata: Metadata = { title: "Cases" };

const TABS = [
  { key: "new", status: "OPEN", label: "New", empty: "No new concerns." },
  { key: "active", status: "ACTIVE", label: "Being handled", empty: "Nothing being handled." },
  { key: "closed", status: "CLOSED", label: "Closed", empty: "No closed cases." },
] as const;

export default async function CasesPage(props: PageProps<"/app/cases">) {
  const actor = await requireActor();
  if (!handlesCases(actor)) notFound();
  const params = await props.searchParams;
  const tab = TABS.find((t) => t.key === first(params.tab)) ?? TABS[0];
  const [cases, counts] = await Promise.all([listCases(actor, tab.status), caseCounts(actor)]);
  const done = first(params.moved) ? "Moved to the MC. Its case handlers take it from here." : first(params.deleted) ? "Case deleted." : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Cases</h1>
          <p className="t-muted">Concerns sent to your committees. Opening a case is logged, and nobody linked to a case can open it.</p>
        </div>
      </div>
      <nav className={`pill-nav ${s.tabs}`} aria-label="Cases">
        {TABS.map((t) => (
          <Link key={t.key} href={t.key === "new" ? "/app/cases" : `/app/cases?tab=${t.key}`} aria-current={t.key === tab.key ? "page" : undefined}>
            {t.label} <span className="t-muted">{counts[t.status]}</span>
          </Link>
        ))}
      </nav>
      <div className={s.narrow}>
        {done && (
          <div className="alert alert-success" role="status">
            <CircleCheck className="ic" aria-hidden />
            <p>{done}</p>
          </div>
        )}
        <section className="card" aria-label={tab.label}>
          {cases.length === 0 ? (
            <p className={s.body}>{tab.empty}</p>
          ) : (
            <div className={s.scroll}>
              <table className={s.table}>
                <caption className="sr-only">{tab.label} cases</caption>
                <thead>
                  <tr>
                    <th scope="col">Raised</th>
                    <th scope="col">About</th>
                    <th scope="col">Committee</th>
                    <th scope="col">{tab.status === "CLOSED" ? "Closed" : "Handled by"}</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c) => (
                    <tr key={c.id}>
                      <td>{shortDate(c.raisedOn)}</td>
                      <td>
                        <Link href={`/app/cases/${c.id}`}>{CASE_KINDS[c.kind]}</Link>
                      </td>
                      <td>{c.office}</td>
                      <td>{tab.status === "CLOSED" ? shortDate(c.closedAt!) : (c.handler ?? <span className="t-muted">Nobody yet</span>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
