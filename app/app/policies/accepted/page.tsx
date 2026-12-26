import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { requireActor } from "@/lib/auth/server";
import { POLICY_AUDIENCES } from "@/lib/compliance/values";
import { acceptanceTable, policyOffices } from "@/lib/data/policies";

import { first, toInt } from "../../people/shared";
import s from "../../compliance.module.css";
import { PolicyTabs } from "../Tabs";

export const metadata: Metadata = { title: "Who accepted" };

export default async function AcceptedPage(props: PageProps<"/app/policies/accepted">) {
  const actor = await requireActor();
  const offices = await policyOffices(actor);
  if (!offices.length) notFound();
  const asked = toInt(first((await props.searchParams).lc));
  const office = offices.find((o) => o.id === asked) ?? offices.find((o) => actor.grants.some((g) => g.officeId === o.id)) ?? offices[0];
  const policies = await acceptanceTable(actor, office.id);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Policies</h1>
          <p className="t-muted">Who in {office.label} has accepted each policy.</p>
        </div>
        {offices.length > 1 && (
          <SelectNav label="Committee" value={`/app/policies/accepted?lc=${office.id}`} options={offices.map((o) => ({ href: `/app/policies/accepted?lc=${o.id}`, label: o.label }))} />
        )}
      </div>
      <PolicyTabs current="accepted" />
      <div className={s.narrow}>
        {policies.length === 0 && (
          <section className="card">
            <p className={s.body}>No policies yet.</p>
          </section>
        )}
        {policies.map((p) => (
          <section key={p.id} className="card" aria-labelledby={`accepted-${p.id}`}>
            <div className="card-head">
              <h2 id={`accepted-${p.id}`}>{p.title}</h2>
              <span className="t-sm t-muted">
                {p.accepted} of {p.asked} accepted
              </span>
            </div>
            <div className={s.body}>
              <p className={s.meta}>For {POLICY_AUDIENCES[p.audience].toLowerCase()}.</p>
              {p.waiting.length === 0 ? (
                <p className={s.status}>
                  <CircleCheck className="ic" aria-hidden />
                  {p.asked ? "Everyone has accepted." : "Nobody here is asked to accept it."}
                </p>
              ) : (
                <div>
                  <h3 className="t-sm t-muted">Still to accept</h3>
                  <ul className={s.waiting}>
                    {p.waiting.map((w) => (
                      <li key={w.id}>
                        <Link href={`/app/people/${w.id}`}>{w.fullName}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
