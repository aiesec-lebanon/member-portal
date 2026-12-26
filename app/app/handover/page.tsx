import type { Metadata } from "next";

import { requireActor } from "@/lib/auth/server";
import { getHandovers } from "@/lib/data/handovers";
import { roleDates, shortDateTime, termOf } from "@/lib/format";

import s from "../onboarding/onboarding.module.css";
import { HandoverForm } from "./HandoverForm";

export const metadata: Metadata = { title: "Handover" };

// Terms are named like 26.27; a role that didn't fill one shows its months.
const when = (startsOn: Date | null, endsOn: Date | null) => roleDates(startsOn, endsOn) ?? (startsOn ? `Term ${termOf(startsOn)}` : null);

export default async function HandoverPage() {
  const actor = await requireActor();
  const roles = await getHandovers(actor);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Handover</h1>
          <p className="t-muted">What the next person in each of your roles needs to know. They see it when they take the role.</p>
        </div>
      </div>
      <div className={s.roles}>
        {roles.length === 0 && <p className="t-muted">No roles yet. They come from EXPA.</p>}
        {roles.map((r) => (
          <section key={r.positionId} className="card" aria-labelledby={`role-${r.positionId}`}>
            <div className={`card-head ${s.roleHead}`}>
              <div>
                <h2 id={`role-${r.positionId}`}>{r.title}</h2>
                <p>{[r.office, when(r.startsOn, r.endsOn)].filter(Boolean).join(", ")}</p>
              </div>
              {r.current && <span className="tag tag-blue">Now</span>}
            </div>
            <HandoverForm positionId={r.positionId} body={r.handover?.body ?? ""} saved={r.handover ? shortDateTime(r.handover.updatedAt) : null} />
            {r.before.length > 0 && (
              <div className={`${s.cardBody} ${s.before}`}>
                <h3>From the people before you</h3>
                {r.before.map((b, i) => (
                  <details key={i}>
                    <summary>
                      {b.fullName}
                      <span>{when(b.startsOn, b.endsOn)}</span>
                    </summary>
                    <p className={s.text}>{b.body}</p>
                  </details>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
