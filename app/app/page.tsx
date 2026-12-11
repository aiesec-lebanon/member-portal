import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";

import { RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { detailsPrompt } from "@/lib/data/details";
import { getMyProfile } from "@/lib/data/profile";
import { firstName, greeting, longDate, officeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import { putOffDetailsAction } from "./profile/details/actions";
import styles from "./member-home.module.css";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const actor = await requireActor();
  const [me, prompt] = await Promise.all([getMyProfile(actor), detailsPrompt(actor)]);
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

      {prompt && (
        <section className={cn("card max-w-3xl", styles.nudge)} aria-labelledby="nudge">
          <ClipboardList className="ic" aria-hidden />
          <div>
            <h2 id="nudge">{prompt === "check" ? "Check your details" : "Add your details"}</h2>
            <p>
              {prompt === "check"
                ? "We copied what your EXPA profile has. Add anything missing, such as an emergency contact."
                : "Your phone, studies and birthday, so your LC can reach you. It takes a minute."}
            </p>
          </div>
          <form action={putOffDetailsAction}>
            <ButtonLink href="/app/profile/details">{prompt === "check" ? "Check details" : "Add details"}</ButtonLink>
            <button type="submit" className={buttonClass({ variant: "ghost" })}>
              Not now
            </button>
          </form>
        </section>
      )}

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
