import { CircleCheck } from "lucide-react";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";
import type { myJourneys } from "@/lib/data/onboarding";
import { dayMonthUtc, firstName } from "@/lib/format";

import s from "./onboarding/onboarding.module.css";

type Journeys = Awaited<ReturnType<typeof myJourneys>>;

function Bar({ done, total, overdue }: { done: number; total: number; overdue: number }) {
  return (
    <div className={s.homeProgress}>
      <span className="meter" aria-hidden="true">
        <span style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
      </span>
      <span>
        {done} of {total} done{overdue > 0 && `, ${overdue} overdue`}
      </span>
    </div>
  );
}

// Your own checklist while you join or leave, and the newcomers you are a buddy to.
export function JourneyCards({ journeys, handoverWritten }: { journeys: Journeys; handoverWritten: boolean }) {
  return (
    <>
      {journeys.own.map((j) => {
        const leaving = j.kind === "OFFBOARDING";
        return (
          <section key={j.id} className={`card max-w-3xl ${s.homeCard}`} aria-labelledby={`journey-${j.id}`}>
            <div className={s.homeHead}>
              <h2 id={`journey-${j.id}`}>{leaving ? "Before you go" : "Your first weeks"}</h2>
              {j.buddy && <span className="t-sm t-muted">Your buddy is {j.buddy}</span>}
            </div>
            <Bar done={j.done} total={j.total} overdue={j.overdue} />
            {j.next.length > 0 && (
              <ul className={s.next}>
                {j.next.map((t) => (
                  <li key={t.id}>
                    {t.link ? <Link href={t.link}>{t.title}</Link> : t.title}
                    <span className={t.overdue ? s.late : undefined}>
                      {t.overdue ? "Overdue since" : "Due"} {dayMonthUtc(t.dueOn)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {leaving && (
              <ul className={s.next}>
                <li>
                  <Link href={`/app/onboarding/${j.id}#exit-survey`}>Exit survey</Link>
                  {j.surveySent ? (
                    <span>
                      <CircleCheck className="ic" aria-hidden /> Sent
                    </span>
                  ) : (
                    <span>Three questions</span>
                  )}
                </li>
                <li>
                  <Link href="/app/handover">Handover</Link>
                  <span>{handoverWritten ? "Written" : "For the next person in your role"}</span>
                </li>
              </ul>
            )}
            <div className={s.homeLinks}>
              <ButtonLink href={`/app/onboarding/${j.id}`} variant="secondary">
                Open checklist
              </ButtonLink>
            </div>
          </section>
        );
      })}
      {journeys.buddying.map((j) => (
        <section key={j.id} className={`card max-w-3xl ${s.homeCard}`} aria-labelledby={`buddy-${j.id}`}>
          <div className={s.homeHead}>
            <h2 id={`buddy-${j.id}`}>You&apos;re {firstName(j.fullName)}&apos;s buddy</h2>
          </div>
          <p className="t-sm t-muted">Check in during their first weeks. Their checklist shows how they&apos;re doing.</p>
          <Bar done={j.done} total={j.total} overdue={j.overdue} />
          <div className={s.homeLinks}>
            <ButtonLink href={`/app/onboarding/${j.id}`} variant="secondary">
              See checklist
            </ButtonLink>
          </div>
        </section>
      ))}
    </>
  );
}
