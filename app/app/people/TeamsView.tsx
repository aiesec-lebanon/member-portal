import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import type { Actor } from "@/lib/access/policy";
import { listTeams, type TeamMember } from "@/lib/data/teams";
import { dayTime, initials, officeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import styles from "./people.module.css";
import { first, type Params, toInt, ViewSwitch } from "./shared";

function Name({ m }: { m: TeamMember }) {
  if (m.self) return <Link href="/app/profile">{m.fullName}</Link>;
  return m.canOpen ? <Link href={`/app/people/${m.id}`}>{m.fullName}</Link> : <strong>{m.fullName}</strong>;
}

const You = ({ m }: { m: TeamMember }) => m.self && <span className={cn("tag tag-blue", styles.you)}>You</span>;
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

export async function TeamsView({ actor, params }: { actor: Actor; params: Params }) {
  const t = await listTeams(actor, { officeId: toInt(first(params.office)), term: first(params.term) });
  const where = officeLabel(t.office);
  const at = (term: string) => `/app/people?office=${t.office.id}&term=${term}`;
  const i = t.terms.indexOf(t.term);
  const [older, newer] = [t.terms[i + 1], t.terms[i - 1]];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">People</h1>
          <p className="sub">
            {t.leader
              ? `${people(t.count)} in ${where} in term ${t.term}${t.syncedAt ? `, synced from GIS on ${dayTime(t.syncedAt)}.` : "."}`
              : "Who is in your LC and the Member Committee this term, by team."}
          </p>
        </div>
        {t.leader && <ViewSwitch current="teams" />}
      </div>

      {t.leader ? (
        <div className={styles.bar}>
          {t.offices.length > 1 && (
            <form className={styles.pick} action="/app/people">
              <select className={`select ${styles.filter}`} name="office" aria-label="Committee" defaultValue={t.office.id}>
                {t.offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {officeLabel(o)}
                  </option>
                ))}
              </select>
              <button type="submit" className={buttonClass({ variant: "secondary" })}>
                Show
              </button>
            </form>
          )}
          <div className={styles.stepper} role="group" aria-label="Term">
            {older ? (
              <Link href={at(older)} aria-label={`Term ${older}`}>
                <ChevronLeft className="ic" aria-hidden />
              </Link>
            ) : (
              <span aria-hidden="true">
                <ChevronLeft className="ic" />
              </span>
            )}
            <strong>Term {t.term}</strong>
            {newer ? (
              <Link href={at(newer)} aria-label={`Term ${newer}`}>
                <ChevronRight className="ic" aria-hidden />
              </Link>
            ) : (
              <span aria-hidden="true">
                <ChevronRight className="ic" />
              </span>
            )}
          </div>
        </div>
      ) : (
        t.offices.length > 1 && (
          <nav className={cn("pill-nav", styles.pills)} aria-label="Committee">
            {[...t.offices].sort((a, b) => Number(a.kind === "MC") - Number(b.kind === "MC")).map((o) => (
              <Link key={o.id} href={`/app/people?office=${o.id}`} aria-current={o.id === t.office.id ? "page" : undefined}>
                {officeLabel(o)}
              </Link>
            ))}
          </nav>
        )
      )}

      <section aria-labelledby="committee">
        <h2 id="committee" className={cn("t-h3", styles.committee)}>
          {where} <span className="t-sm t-muted">{people(t.count)}</span>
        </h2>
        {t.count === 0 && (
          <p className={cn("card", styles.empty)}>{t.term === t.currentTerm ? "No one holds a position here this term." : "No one held a position here that term."}</p>
        )}
        {t.presidents.map((m) => (
          <div key={m.id} className={cn("card", styles.president)}>
            <span className="avatar avatar-lg avatar-blue" aria-hidden="true">
              {initials(m.fullName)}
            </span>
            <div className={styles.who}>
              <Name m={m} />
              <p>{m.title}, president</p>
            </div>
            <You m={m} />
          </div>
        ))}
        <div className={styles.teams}>
          {t.teams.map((team) => (
            <article key={team.fn} className="card" aria-label={`${team.fn} team`}>
              <div className="card-head">
                <h3>{team.fn}</h3>
                <span className="tag tag-neutral">{people(team.people.length)}</span>
              </div>
              <ul className={styles.members}>
                {team.people.map((m) => (
                  <li key={m.id} className={cn(m.lead && styles.lead)}>
                    <span className={cn("avatar", m.lead && "avatar-teal")} aria-hidden="true">
                      {initials(m.fullName)}
                    </span>
                    <div className={styles.who}>
                      <Name m={m} />
                      <p>{m.title}</p>
                    </div>
                    <You m={m} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
