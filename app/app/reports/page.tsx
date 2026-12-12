import { Info, Target } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { buttonClass, ButtonLink } from "@/components/ui/Button";
import { committeeReport, committeeTrend, reportOffices, reportTerms, seesEveryCommittee } from "@/lib/data/reports";
import { requireActor } from "@/lib/auth/server";
import { VALUES } from "@/lib/engagement/values";
import { REASONS } from "@/lib/onboarding/defaults";

import { first, toInt } from "../people/shared";
import { AverageValue, count, type FigureRow, FigureTable, HeadlineTiles, hours, Nothing, Ranked, ReportTabs, ShareValue } from "./parts";
import s from "./reports.module.css";
import { TrendCharts } from "./TrendCharts";

export const metadata: Metadata = { title: "Reports" };

const people = (n: number) => (n === 1 ? "1 person" : `${count(n)} people`);

export default async function ReportsPage(props: PageProps<"/app/reports">) {
  const actor = await requireActor();
  const offices = await reportOffices(actor);
  if (offices.length === 0) notFound();
  const params = await props.searchParams;
  const now = new Date();
  const terms = reportTerms(now);
  const lc = toInt(first(params.lc));
  const office = offices.find((o) => o.id === lc) ?? offices.find((o) => actor.grants.some((g) => g.officeId === o.id)) ?? offices[0];
  const term = terms.find((t) => t === first(params.term)) ?? terms[0];
  const [report, trend] = await Promise.all([committeeReport(actor, office.id, term, now), committeeTrend(actor, office.id, term, now)]);
  if (!report) notFound();

  const { figures: f, last, previousTerm: previous, ongoing: soFar } = report;
  const href = (officeId: number, t: string) => `/app/reports?lc=${officeId}&term=${t}`;
  const table = (caption: string, rows: FigureRow[]) => <FigureTable caption={caption} term={term} previous={previous} soFar={soFar} rows={rows} />;
  const n = (a: number, b: number) => ({ now: count(a), before: count(b) });
  const hasTargets = report.headline.some((h) => h.target !== undefined);
  const hidden = (value: number | null, answers: number) => value === null && answers > 0;
  const someHidden = [f, last].some((x) => hidden(x.onboarding.recommend, x.onboarding.surveys) || hidden(x.engagement.pulse, x.engagement.pulseAnswers));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Reports</h1>
          <p className="t-muted">
            {office.label} in {term}
            {soFar ? ` so far, compared with ${previous} up to the same date.` : `, compared with ${previous}.`}
          </p>
        </div>
        <div className={s.filters}>
          {offices.length > 1 && <SelectNav label="Committee" value={href(office.id, term)} options={offices.map((o) => ({ href: href(o.id, term), label: o.label }))} />}
          <SelectNav label="Term" value={href(office.id, term)} options={terms.map((t) => ({ href: href(office.id, t), label: t === terms[0] ? `${t}, this term` : t }))} />
          {report.canSetTargets && (
            <ButtonLink variant="secondary" href={`/app/reports/targets?lc=${office.id}&term=${term}`}>
              <Target className="ic" aria-hidden />
              {hasTargets ? "Change targets" : "Set targets"}
            </ButtonLink>
          )}
        </div>
      </div>
      {seesEveryCommittee(actor) && <ReportTabs current="/app/reports" term={term} />}
      <div className={s.page}>
        {f.optedOut > 0 && (
          <div className={`alert alert-info ${s.note}`}>
            <Info className="ic" aria-hidden />
            <p>{people(f.optedOut)} opted out of statistics in EXPA, so the figures leave them out.</p>
          </div>
        )}
        <section aria-labelledby="headline">
          <h2 id="headline" className="sr-only">
            Main figures
          </h2>
          <HeadlineTiles items={report.headline} previous={previous} soFar={soFar} />
        </section>

        {trend.length > 1 && (
          <section className="card" aria-labelledby="trend">
            <div className="card-head">
              <h2 id="trend">Last {trend.length} terms</h2>
            </div>
            <TrendCharts
              terms={trend.map((t) => t.term)}
              soFar={soFar}
              series={[
                { key: "members", label: "Members", unit: "count", values: trend.map((t) => t.members) },
                { key: "stayed", label: "Stayed from the term before", unit: "percent", values: trend.map((t) => t.stayed) },
                { key: "attendance", label: "Attendance", unit: "percent", values: trend.map((t) => t.attendance) },
                { key: "perMember", label: "Hours per member", unit: "hours", values: trend.map((t) => t.perMember) },
              ]}
            />
            <div className={s.chartFoot}>
              {soFar && <p>{term} counts up to today.</p>}
              <details className={s.numbers}>
                <summary className={buttonClass({ variant: "ghost", size: "sm" })}>Show the numbers</summary>
                <div className={s.scroll}>
                  <table className={s.figures}>
                    <thead>
                      <tr>
                        <th scope="col">Term</th>
                        <th scope="col">Members</th>
                        <th scope="col">Stayed</th>
                        <th scope="col">Attendance</th>
                        <th scope="col">Hours per member</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trend.map((t) => (
                        <tr key={t.term}>
                          <th scope="row">{t.term}</th>
                          <td>{count(t.members)}</td>
                          <td>{t.stayed === null ? <Nothing /> : `${t.stayed}%`}</td>
                          <td>{t.attendance === null ? <Nothing /> : `${t.attendance}%`}</td>
                          <td>{t.perMember === null ? <Nothing /> : hours(t.perMember)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          </section>
        )}

        <div className={s.sections}>
          <section className="card" aria-labelledby="people">
            <div className="card-head">
              <h2 id="people">People</h2>
            </div>
            <div className={s.body}>
              {table("People", [
                { label: "Members", ...n(f.people.members, last.people.members) },
                { label: "In a leadership role", ...n(f.people.leaders, last.people.leaders) },
                { label: "Joined AIESEC", ...n(f.people.joined, last.people.joined) },
                { label: "Left AIESEC", ...n(f.people.left, last.people.left) },
                { label: "Stayed from the term before", now: <ShareValue share={f.people.stayed} />, before: <ShareValue share={last.people.stayed} /> },
              ])}
            </div>
          </section>

          {office.kind === "LC" && (
            <section className="card" aria-labelledby="recruitment">
              <div className="card-head">
                <h2 id="recruitment">Recruitment</h2>
              </div>
              <div className={s.body}>
                {table("Recruitment", [
                  { label: "Applications", ...n(f.recruitment.applications, last.recruitment.applications) },
                  { label: "Joined", ...n(f.recruitment.joined, last.recruitment.joined) },
                  { label: "Not selected", ...n(f.recruitment.notSelected, last.recruitment.notSelected) },
                  { label: "Withdrew", ...n(f.recruitment.withdrew, last.recruitment.withdrew) },
                  { label: "Still open", ...n(f.recruitment.open, last.recruitment.open) },
                  {
                    label: "Typical days to a decision",
                    now: f.recruitment.daysToDecision === null ? <Nothing /> : count(f.recruitment.daysToDecision),
                    before: last.recruitment.daysToDecision === null ? <Nothing /> : count(last.recruitment.daysToDecision),
                  },
                ])}
              </div>
            </section>
          )}

          <section className="card" aria-labelledby="journeys">
            <div className="card-head">
              <h2 id="journeys">Onboarding and leaving</h2>
            </div>
            <div className={s.body}>
              {table("Onboarding and leaving", [
                { label: "Onboarding started", ...n(f.onboarding.newcomers, last.onboarding.newcomers) },
                { label: "Finished their checklist", now: <ShareValue share={f.onboarding.finished} />, before: <ShareValue share={last.onboarding.finished} /> },
                { label: "Offboarding started", ...n(f.onboarding.leavers, last.onboarding.leavers) },
                { label: "Exit surveys answered", ...n(f.onboarding.surveys, last.onboarding.surveys) },
                {
                  label: "Would recommend AIESEC",
                  now: <AverageValue value={f.onboarding.recommend} outOf={10} answers={f.onboarding.surveys} />,
                  before: <AverageValue value={last.onboarding.recommend} outOf={10} answers={last.onboarding.surveys} />,
                },
              ])}
              <Ranked title={`Why people left in ${term}`} items={f.onboarding.reasons.map((r) => ({ label: REASONS[r.key], count: r.count }))} />
            </div>
          </section>

          <section className="card" aria-labelledby="meetings">
            <div className="card-head">
              <h2 id="meetings">Meetings and hours</h2>
            </div>
            <div className={s.body}>
              {table("Meetings and hours", [
                { label: "Meetings held", ...n(f.meetings.held, last.meetings.held) },
                { label: "Attendance", now: <ShareValue share={f.meetings.attendance} />, before: <ShareValue share={last.meetings.attendance} /> },
                { label: "Hours volunteered", now: hours(f.meetings.hours), before: hours(last.meetings.hours) },
                { label: "In meetings", now: hours(f.meetings.fromMeetings), before: hours(last.meetings.fromMeetings) },
                { label: "Logged and confirmed", now: hours(f.meetings.logged), before: hours(last.meetings.logged) },
                {
                  label: "Hours per member",
                  now: f.meetings.perMember === null ? <Nothing /> : hours(f.meetings.perMember),
                  before: last.meetings.perMember === null ? <Nothing /> : hours(last.meetings.perMember),
                },
              ])}
            </div>
          </section>

          <section className="card" aria-labelledby="engagement">
            <div className="card-head">
              <h2 id="engagement">Engagement</h2>
            </div>
            <div className={s.body}>
              {table("Engagement", [
                { label: "Recognition given", ...n(f.engagement.recognition, last.engagement.recognition) },
                { label: "Check-ins logged", ...n(f.engagement.checkIns, last.engagement.checkIns) },
                { label: "Pulse answers", ...n(f.engagement.pulseAnswers, last.engagement.pulseAnswers) },
                {
                  label: "Pulse average",
                  now: <AverageValue value={f.engagement.pulse} outOf={5} answers={f.engagement.pulseAnswers} />,
                  before: <AverageValue value={last.engagement.pulse} outOf={5} answers={last.engagement.pulseAnswers} />,
                },
              ])}
              <Ranked title={`Recognition by value in ${term}`} items={f.engagement.byValue.map((v) => ({ label: VALUES[v.key], count: v.count }))} />
            </div>
          </section>

          <section className="card" aria-labelledby="growth">
            <div className="card-head">
              <h2 id="growth">Growth</h2>
            </div>
            <div className={s.body}>
              {table("Growth", [
                { label: "Members with goals", now: <ShareValue share={f.growth.withGoals} />, before: <ShareValue share={last.growth.withGoals} /> },
                { label: "Goals done", now: <ShareValue share={f.growth.goalsDone} />, before: <ShareValue share={last.growth.goalsDone} /> },
                { label: "Members reviewed", now: <ShareValue share={f.growth.reviewed} />, before: <ShareValue share={last.growth.reviewed} /> },
                { label: "Trainings held", ...n(f.meetings.trainings, last.meetings.trainings) },
                { label: "Training attendances", ...n(f.meetings.trainingsAttended, last.meetings.trainingsAttended) },
                { label: "Learning added", ...n(f.growth.learning, last.growth.learning) },
                { label: "Said what they'd like next term", now: <ShareValue share={f.growth.nextTerm} />, before: <ShareValue share={last.growth.nextTerm} /> },
              ])}
            </div>
          </section>
        </div>
        {someHidden && <p className="t-sm t-muted">Averages of answers show from 5 answers, so nobody&apos;s answer can be picked out.</p>}
      </div>
    </>
  );
}
