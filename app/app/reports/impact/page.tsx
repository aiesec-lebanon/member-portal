import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { shortDate } from "@/lib/format";
import { requireActor } from "@/lib/auth/server";
import { impactReport, reportTerms, seesEveryCommittee } from "@/lib/data/reports";
import { termDays } from "@/lib/growth/rules";
import { LEARNING_KIND } from "@/lib/growth/values";

import { PrintButton } from "../../letter/PrintButton";
import { first } from "../../people/shared";
import { count, hours, ReportTabs } from "../parts";
import s from "../reports.module.css";

export const metadata: Metadata = { title: "Impact" };

const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

export default async function ImpactPage(props: PageProps<"/app/reports/impact">) {
  const actor = await requireActor();
  if (!seesEveryCommittee(actor)) notFound();
  const now = new Date();
  const terms = reportTerms(now);
  const asked = first((await props.searchParams).term);
  const term = terms.find((t) => t === asked) ?? terms[0];
  const report = (await impactReport(actor, term, now))!;
  const { people, meetings, growth, engagement, onboarding } = report.figures;
  const noon = (day: string) => shortDate(new Date(`${day}T12:00:00Z`));
  const span = `${noon(termDays(term).from)} to ${report.ongoing ? `${shortDate(now)}, so far` : noon(`20${term.slice(3)}-06-30`)}`;
  const learning = growth.learningByKind.map((k) => plural(k.count, LEARNING_KIND[k.key].toLowerCase(), `${LEARNING_KIND[k.key].toLowerCase()}s`)).join(", ");

  return (
    <>
      <div className="page-head no-print">
        <div>
          <h1 className="t-title">Reports</h1>
          <p className="t-muted">A summary of {term} for partners and the national board.</p>
        </div>
        <div className={s.filters}>
          <SelectNav label="Term" value={`/app/reports/impact?term=${term}`} options={terms.map((t) => ({ href: `/app/reports/impact?term=${t}`, label: t === terms[0] ? `${t}, this term` : t }))} />
          <PrintButton />
        </div>
      </div>
      <div className="no-print">
        <ReportTabs current="/app/reports/impact" term={term} />
      </div>
      <article className={`card ${s.impact}`} aria-labelledby="impact">
        <Image src="/brand/aiesec-logo-blue.svg" alt="AIESEC" width={1189} height={169} unoptimized className={s.logo} />
        <div className={s.impactHead}>
          <h2 id="impact">AIESEC in Lebanon in {term}</h2>
          <p>{span}</p>
        </div>
        <div className={s.hero}>
          <strong>{count(people.members)}</strong>
          <span>members across {plural(report.committees, "committee", "committees")}</span>
        </div>
        <dl className={s.impactGrid}>
          <div>
            <dt>Hours volunteered</dt>
            <dd>
              {hours(meetings.hours)}
              {meetings.perMember !== null && <small>{hours(meetings.perMember)} per member</small>}
            </dd>
          </div>
          <div>
            <dt>Joined AIESEC</dt>
            <dd>{count(people.joined)}</dd>
          </div>
          <div>
            <dt>In a leadership role</dt>
            <dd>{count(people.leaders)}</dd>
          </div>
          <div>
            <dt>Stayed from the term before</dt>
            <dd>
              {people.stayed.percent === null ? "–" : `${people.stayed.percent}%`}
              {people.stayed.of > 0 && <small>{`${count(people.stayed.count)} of ${count(people.stayed.of)}`}</small>}
            </dd>
          </div>
          <div>
            <dt>Attendance at meetings</dt>
            <dd>
              {meetings.attendance.percent === null ? "–" : `${meetings.attendance.percent}%`}
              <small>{plural(meetings.held, "meeting", "meetings")}</small>
            </dd>
          </div>
          <div>
            <dt>Trainings</dt>
            <dd>
              {count(meetings.trainings)}
              <small>{plural(meetings.trainingsAttended, "attendance", "attendances")}</small>
            </dd>
          </div>
          <div>
            <dt>Conferences, courses and workshops</dt>
            <dd>
              {count(growth.learning)}
              {learning && <small>{learning}</small>}
            </dd>
          </div>
          <div>
            <dt>Recognition given</dt>
            <dd>{count(engagement.recognition)}</dd>
          </div>
          <div>
            <dt>Leavers who would recommend AIESEC</dt>
            <dd>
              {onboarding.recommend === null ? "–" : `${onboarding.recommend.toLocaleString("en-GB")} out of 10`}
              <small>{onboarding.recommend === null ? "Shows from 5 answers" : plural(onboarding.surveys, "answer", "answers")}</small>
            </dd>
          </div>
        </dl>
        <p className={s.impactNote}>
          Members are everyone with a role in AIESEC in Lebanon during the term.
          {report.figures.optedOut > 0 && ` ${plural(report.figures.optedOut, "person", "people")} who opted out of statistics in EXPA ${report.figures.optedOut === 1 ? "isn't" : "aren't"} counted.`}
        </p>
      </article>
    </>
  );
}
