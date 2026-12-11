import type { Metadata } from "next";

import { RoleHistory } from "@/components/app/RoleHistory";
import { requireActor } from "@/lib/auth/server";
import { getMyProfile } from "@/lib/data/profile";
import { firstName, greeting, longDate, officeLabel } from "@/lib/format";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const actor = await requireActor();
  const me = await getMyProfile(actor);
  const now = new Date();
  const lead = me.positions.find((p) => p.current);
  const who = lead ? `${lead.title}, ${officeLabel(lead.office)}` : "Alumni of AIESEC in Lebanon";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">
            {greeting(now)}, {firstName(me.fullName)}
          </h1>
          <p className="sub">
            {who}. {longDate(now)}.
          </p>
        </div>
      </div>

      <section className="card max-w-3xl" aria-labelledby="roles">
        <div className="card-head">
          <h2 id="roles">Your roles</h2>
          <span className="t-sm t-muted">From EXPA, updated nightly</span>
        </div>
        <RoleHistory positions={me.positions} />
      </section>
    </>
  );
}
