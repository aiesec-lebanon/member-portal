import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";

import { RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { myAnnouncements } from "@/lib/data/announcements";
import { newBugCount } from "@/lib/data/bugs";
import { newConcerns } from "@/lib/data/cases";
import { deliveredWithoutHours } from "@/lib/data/clickup";
import { detailsPrompt } from "@/lib/data/details";
import { homeEvents } from "@/lib/data/events";
import { hasHandover } from "@/lib/data/handovers";
import { hoursToConfirm } from "@/lib/data/hours";
import { nextMeeting } from "@/lib/data/meetings";
import { policiesToAccept } from "@/lib/data/policies";
import { myJourneys } from "@/lib/data/onboarding";
import { getMyProfile } from "@/lib/data/profile";
import { pulsesToAnswer } from "@/lib/data/pulse";
import { recentlyRecognised } from "@/lib/data/recognition";
import { reviewCards } from "@/lib/data/reviews";
import { firstName, greeting } from "@/lib/format";
import { cn } from "@/lib/utils";

import { NewConcernsCard, PoliciesCard } from "./ComplianceCards";
import { AnnouncementsCard, PulseCards, RecognisedCard } from "./EngagementCards";
import { ReviewCards } from "./GrowthCards";
import { JourneyCards } from "./JourneyCards";
import { NewBugsCard } from "./PlatformCards";
import { NextMeeting } from "./NextMeeting";
import { UpcomingEvents } from "./UpcomingEvents";
import { putOffDetailsAction } from "./profile/details/actions";
import styles from "./member-home.module.css";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const actor = await requireActor();
  const [me, prompt, journeys, handoverWritten, meeting, toConfirm, toSet, pulses, announcements, recognised, reviews, policies, concerns, bugs, events] = await Promise.all([
    getMyProfile(actor),
    detailsPrompt(actor),
    myJourneys(actor),
    hasHandover(actor),
    nextMeeting(actor),
    hoursToConfirm(actor),
    deliveredWithoutHours(actor),
    pulsesToAnswer(actor),
    myAnnouncements(actor),
    recentlyRecognised(actor),
    reviewCards(actor),
    policiesToAccept(actor),
    newConcerns(actor),
    newBugCount(actor),
    homeEvents(actor),
  ]);
  const now = new Date();
  // A newcomer's checklist already asks them to check their details.
  const nudge = prompt && !journeys.own.some((j) => j.kind === "ONBOARDING");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">
            {greeting(now)}, {firstName(me.fullName)}
          </h1>
        </div>
      </div>

      {nudge && (
        <section className={cn("card", styles.nudge)} aria-labelledby="nudge">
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

      <div className="split">
        <div className="stack">
          <JourneyCards journeys={journeys} handoverWritten={handoverWritten} />
          <PoliciesCard items={policies} />
          <NewConcernsCard count={concerns} />
          <NewBugsCard count={bugs} />
          <PulseCards pulses={pulses} />
          <ReviewCards cards={reviews} />
          <NextMeeting meeting={meeting} toConfirm={toConfirm.length} toSet={toSet} />
          <UpcomingEvents events={events} />
          <AnnouncementsCard items={announcements} />
        </div>
        <div className="stack">
          <RecognisedCard items={recognised} />
          <section className="card" aria-labelledby="roles">
            <div className="card-head">
              <h2 id="roles">Your roles</h2>
            </div>
            <RoleHistory positions={me.positions} />
          </section>
        </div>
      </div>
    </>
  );
}
