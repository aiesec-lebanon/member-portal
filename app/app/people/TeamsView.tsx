import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import type { Actor } from "@/lib/access/policy";
import { listTeams, type TeamMember } from "@/lib/data/teams";
import { functionName, initials, officeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import styles from "./people.module.css";
import { first, type Params, toInt, ViewSwitch } from "./shared";

function Name({ m }: { m: TeamMember }) {
  if (m.self) return <Link href="/app/profile">{m.fullName}</Link>;
  return m.canOpen ? <Link href={`/app/people/${m.id}`}>{m.fullName}</Link> : <strong>{m.fullName}</strong>;
}

const You = ({ m }: { m: TeamMember }) => m.self && <span className={cn("tag tag-blue", styles.you)}>You</span>;
// More committees than this get a dropdown.
const PILLS = 4;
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
        <h1 className="t-title">People</h1>
        {t.leader && <ViewSwitch current="teams" />}
      </div>

      {(t.offices.length > 1 || t.leads) && (
        <div className={styles.bar}>
          {t.offices.length > PILLS ? (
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
          ) : (
            t.offices.length > 1 && (
              <nav className="pill-nav" aria-label="Committee">
                {[...t.offices].sort((a, b) => Number(a.kind === "MC") - Number(b.kind === "MC")).map((o) => (
                  <Link key={o.id} href={`/app/people?office=${o.id}`} aria-current={o.id === t.office.id ? "page" : undefined}>
                    {officeLabel(o)}
                  </Link>
                ))}
              </nav>
            )
          )}
          {t.leads && (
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
          )}
        </div>
      )}

      <section aria-labelledby="committee">
        {/* With a picker or pills on screen, the name is already there. */}
        <h2 id="committee" className={t.offices.length > 1 ? "sr-only" : cn("t-h3", styles.committee)}>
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
              <p>{m.title}</p>
            </div>
            <You m={m} />
          </div>
        ))}
        <div className={styles.teams}>
          {t.teams.map((team) => (
            <article key={team.fn} className="card" aria-label={`${functionName(team.fn)} team`}>
              <div className="card-head">
                <h3>{functionName(team.fn)}</h3>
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
