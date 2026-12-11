import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";

import { RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { detailsPrompt } from "@/lib/data/details";
import { getMyProfile } from "@/lib/data/profile";
import { firstName, greeting } from "@/lib/format";
import { cn } from "@/lib/utils";

import { putOffDetailsAction } from "./profile/details/actions";
import styles from "./member-home.module.css";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const actor = await requireActor();
  const [me, prompt] = await Promise.all([getMyProfile(actor), detailsPrompt(actor)]);
  const now = new Date();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">
            {greeting(now)}, {firstName(me.fullName)}
          </h1>
        </div>
      </div>

      {prompt && (
        <section className={cn("card max-w-3xl", styles.nudge)} aria-labelledby="nudge">
          <ClipboardList className="ic" aria-hidden />
          <div>
            <h2 id="nudge">{prompt === "check" ? "Check your details" : "Add your details"}</h2>
            <p>
              {prompt === "check" ? "We filled them in from EXPA. Add what's missing, like an emergency contact." : "So your LC can reach you."}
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
        </div>
        <RoleHistory positions={me.positions} />
      </section>
    </>
  );
}
