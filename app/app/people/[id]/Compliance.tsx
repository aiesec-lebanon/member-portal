import { CircleCheck } from "lucide-react";
import Link from "next/link";

import type { personCases } from "@/lib/data/cases";
import type { personPolicies } from "@/lib/data/policies";
import { CASE_KINDS, CASE_STATUS } from "@/lib/compliance/values";
import { shortDate } from "@/lib/format";

import s from "../../compliance.module.css";

export function Policies({ data }: { data: NonNullable<Awaited<ReturnType<typeof personPolicies>>> }) {
  if (data.length === 0) return null;
  return (
    <section className="card" aria-labelledby="person-policies">
      <div className="card-head">
        <h2 id="person-policies">Policies</h2>
      </div>
      <ul className={s.list}>
        {data.map((p) => (
          <li key={p.id}>
            <div className={s.itemHead}>
              <span>{p.title}</span>
              {p.acceptedAt ? (
                <span className={s.done}>
                  <CircleCheck className="ic" aria-hidden />
                  Accepted {shortDate(p.acceptedAt)}
                </span>
              ) : (
                <span className="tag tag-warning">Not yet</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Cases({ data }: { data: NonNullable<Awaited<ReturnType<typeof personCases>>> }) {
  if (data.length === 0) return null;
  return (
    <section className="card" aria-labelledby="person-cases">
      <div className="card-head">
        <h2 id="person-cases">Cases</h2>
      </div>
      <ul className={s.list}>
        {data.map((c) => (
          <li key={c.id}>
            <div className={s.itemHead}>
              <Link href={`/app/cases/${c.id}`}>
                {CASE_KINDS[c.kind]}, {shortDate(c.raisedOn)}
              </Link>
              <span className="tag tag-neutral">{CASE_STATUS[c.status]}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
