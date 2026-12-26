import { CircleCheck, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { type JourneyRow, listJourneys, onboardingOffices } from "@/lib/data/onboarding";
import { dayMonthUtc, initials } from "@/lib/format";

import { first, toInt } from "../people/shared";
import s from "./onboarding.module.css";

export const metadata: Metadata = { title: "Onboarding" };

type Query = { lc?: number; kind?: "leaving"; show?: "finished" };

function href(query: Query): string {
  const params = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])));
  const text = params.toString();
  return text ? `/app/onboarding?${text}` : "/app/onboarding";
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <span className={s.progress}>
      <span className="meter" aria-hidden="true">
        <span style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
      </span>
      {done} of {total}
    </span>
  );
}

function Rows({ rows, leaving }: { rows: JourneyRow[]; leaving: boolean }) {
  return (
    <div className={s.tableScroll}>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">{leaving ? "Left" : "Started"}</th>
            <th scope="col">{leaving ? "Exit survey" : "Buddy"}</th>
            <th scope="col">Tasks done</th>
            <th scope="col">
              <span className="sr-only">Overdue</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/app/onboarding/${r.id}`} className={s.person}>
                  <span className="avatar avatar-blue" aria-hidden="true">
                    {initials(r.fullName)}
                  </span>
                  <strong>{r.fullName}</strong>
                </Link>
              </td>
              <td className="t-num">{dayMonthUtc(r.startsOn)}</td>
              <td>
                {leaving ? (
                  r.surveySent ? (
                    <span className="tag tag-success">
                      <CircleCheck className="ic" aria-hidden />
                      Sent
                    </span>
                  ) : (
                    <span className="t-muted">Not yet</span>
                  )
                ) : (
                  (r.buddy ?? <span className="t-muted">None yet</span>)
                )}
              </td>
              <td>
                <Progress done={r.done} total={r.total} />
              </td>
              <td>{r.overdue > 0 && <span className="tag tag-warning">{r.overdue} overdue</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function OnboardingPage(props: PageProps<"/app/onboarding">) {
  const actor = await requireActor();
  const offices = await onboardingOffices(actor, "onboard.manage");
  if (offices.length === 0) notFound();
  const params = await props.searchParams;
  const officeId = offices.find((o) => o.id === toInt(first(params.lc)))?.id ?? offices[0].id;
  const leaving = first(params.kind) === "leaving";
  const finished = first(params.show) === "finished";
  const { rows, open } = await listJourneys(actor, officeId, leaving ? "OFFBOARDING" : "ONBOARDING", finished);
  const lc = offices.length > 1 ? officeId : undefined;
  const kind = leaving ? ("leaving" as const) : undefined;

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Onboarding</h1>
        <div className={s.headActions}>
          {offices.length > 1 && (
            <SelectNav label="Committee" value={href({ lc: officeId, kind })} options={offices.map((o) => ({ href: href({ lc: o.id, kind }), label: o.label }))} />
          )}
          {can(actor, { action: "onboard.setup", officeId }) && (
            <Link href={`/app/onboarding/setup?lc=${officeId}`} className={buttonClass({ variant: "secondary" })}>
              <Settings2 className="ic" aria-hidden />
              Checklists
            </Link>
          )}
        </div>
      </div>

      <div className={s.filters}>
        <nav className="pill-nav" aria-label="Who">
          <Link href={href({ lc })} aria-current={leaving ? undefined : "page"}>
            Newcomers <span>{open.ONBOARDING}</span>
          </Link>
          <Link href={href({ lc, kind: "leaving" })} aria-current={leaving ? "page" : undefined}>
            Leavers <span>{open.OFFBOARDING}</span>
          </Link>
        </nav>
        <nav className={s.show} aria-label="Show">
          <Link href={href({ lc, kind })} aria-current={finished ? undefined : "page"}>
            In progress
          </Link>
          <Link href={href({ lc, kind, show: "finished" })} aria-current={finished ? "page" : undefined}>
            Finished
          </Link>
        </nav>
      </div>

      <section className="card" aria-label={leaving ? "Leavers" : "Newcomers"}>
        {rows.length > 0 ? (
          <Rows rows={rows} leaving={leaving} />
        ) : (
          <p className={s.empty}>
            {finished
              ? "None finished yet."
              : leaving
                ? "No one is leaving. Checklists open the day after someone's last role ends in EXPA."
                : "No newcomers. Checklists open when someone's first role starts in EXPA."}
          </p>
        )}
      </section>
    </>
  );
}
