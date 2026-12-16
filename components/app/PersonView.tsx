import { CircleCheck, FileText, Lock, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badges } from "@/components/app/Badges";
import { EventHistory, type JourneyEvent } from "@/components/app/EventHistory";
import { RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink } from "@/components/ui/Button";
import type { PersonDetailsView, PersonPrivate, PersonProfile } from "@/lib/data/profile";
import type { Badge } from "@/lib/engagement/badges";
import { birthdayWithAge, functionName, initials, monthYear, officeLabel, shortDate, titleNamesTeam } from "@/lib/format";
import { KINDS } from "@/lib/onboarding/defaults";
import { displayPhone } from "@/lib/people/details";

import styles from "./person-view.module.css";

const missing = <span className="t-subtle">Not added yet</span>;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children ?? missing}</dd>
    </div>
  );
}

const phoneLink = (phone: string | null) => phone && <a href={`tel:${phone}`}>{displayPhone(phone)}</a>;

function studies(d: PersonDetailsView, thisYear: number): string | null {
  const year = d.graduationYear && (d.graduationYear >= thisYear ? `graduating ${d.graduationYear}` : `graduated ${d.graduationYear}`);
  return [d.fieldOfStudy, d.university, year].filter(Boolean).join(", ") || null;
}

function Details({ details: d, now }: { details: PersonDetailsView | null; now: Date }) {
  return (
    <section className="card" aria-labelledby="details">
      <div className="card-head">
        <h2 id="details">Details</h2>
      </div>
      <dl className={styles.facts}>
        <Fact label="Phone">{phoneLink(d?.phone ?? null)}</Fact>
        <Fact label="Email">{d?.email && <a href={`mailto:${d.email}`}>{d.email}</a>}</Fact>
        <Fact label="Studies">{d && studies(d, now.getUTCFullYear())}</Fact>
        <Fact label="Birthday">{d?.birthday && birthdayWithAge(d.birthday, now)}</Fact>
      </dl>
    </section>
  );
}

const lock = (
  <span className={styles.lock} title="Only presidents and MXP VPs see this">
    <Lock className="ic" aria-hidden />
    <span className="sr-only">Private</span>
  </span>
);

function Private({ data, self }: { data: PersonPrivate; self: boolean }) {
  const e = data.emergency;
  return (
    <>
      <section className="card" aria-labelledby="emergency">
        <div className="card-head">
          <h2 id="emergency">Emergency contact</h2>
          {lock}
        </div>
        {e ? (
          <dl className={styles.facts}>
            <Fact label="Name">{e.relation ? `${e.name}, ${e.relation}` : e.name}</Fact>
            <Fact label="Phone">{phoneLink(e.phone)}</Fact>
          </dl>
        ) : (
          <p className={styles.none}>{missing}</p>
        )}
      </section>
      {!self && (
        <section className="card" aria-labelledby="activity">
          <div className="card-head">
            <h2 id="activity">Activity</h2>
            {lock}
          </div>
          <dl className={styles.facts}>
            <Fact label="Last signed in">{data.lastSignIn ? shortDate(data.lastSignIn) : "Not signed in yet"}</Fact>
          </dl>
        </section>
      )}
    </>
  );
}

function Checklists({ checklists }: { checklists: PersonProfile["checklists"] }) {
  return (
    <section className="card" aria-labelledby="checklists">
      <div className="card-head">
        <h2 id="checklists">Checklists</h2>
      </div>
      <dl className={styles.facts}>
        {checklists.map((c) => (
          <Fact key={c.id} label={KINDS[c.kind]}>
            <Link href={`/app/onboarding/${c.id}`}>{c.finished ? "Finished" : `${c.done} of ${c.total} done`}</Link>
          </Fact>
        ))}
      </dl>
    </section>
  );
}

function Activity({ activity }: { activity: NonNullable<PersonProfile["activity"]> }) {
  return (
    <section className="card" aria-labelledby="activity">
      <div className="card-head">
        <h2 id="activity">Term {activity.term}</h2>
      </div>
      <dl className={styles.facts}>
        <Fact label="Hours">
          {activity.total.toLocaleString("en-GB")} h{activity.pending > 0 && `, ${activity.pending.toLocaleString("en-GB")} h waiting`}
        </Fact>
        <Fact label="Attendance">{activity.rate === null ? "No meetings marked yet" : `${activity.rate}%`}</Fact>
      </dl>
    </section>
  );
}

// One person's record. The same view serves "Your profile" and a leader opening someone from People.
export function PersonView({
  person,
  crumbs,
  self = false,
  editable = false,
  saved = false,
  badges = [],
  events = [],
  children,
}: {
  person: PersonProfile;
  crumbs?: ReactNode;
  self?: boolean;
  editable?: boolean;
  saved?: boolean;
  badges?: Badge[];
  events?: JourneyEvent[];
  // More cards under the role history, such as recognition.
  children?: ReactNode;
}) {
  const now = new Date();
  const lead = person.positions.find((p) => p.current);
  const starts = person.positions.flatMap((p) => (p.startsOn ? [p.startsOn.getTime()] : []));
  const since = starts.length ? monthYear(new Date(Math.min(...starts))) : null;

  return (
    <>
      {crumbs}
      {saved && (
        <div className={`alert alert-info ${styles.notice}`} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Details saved.</p>
        </div>
      )}
      <div className="page-head">
        <div className={styles.profile}>
          <span className="avatar avatar-teal avatar-xl" aria-hidden="true">
            {initials(person.fullName)}
          </span>
          <div>
            <h1>{person.fullName}</h1>
            <p className={styles.meta}>{lead ? `${lead.title}, ${officeLabel(lead.office)}` : "Alumni of AIESEC in Lebanon"}</p>
            <div className={styles.tags}>
              {lead?.function && !titleNamesTeam(lead.title, lead.function) && <span className="tag tag-teal">{functionName(lead.function)}</span>}
              {since && <span className="tag tag-neutral">Member since {since}</span>}
              {!self && <span className="tag tag-neutral">EXPA {person.id}</span>}
            </div>
          </div>
        </div>
        {self && (
          <div className={styles.headActions}>
            {editable && (
              <ButtonLink href="/app/profile/details" variant="secondary">
                <Pencil className="ic" aria-hidden /> Edit details
              </ButtonLink>
            )}
            <ButtonLink href="/app/letter" variant="secondary">
              <FileText className="ic" aria-hidden /> Membership letter
            </ButtonLink>
          </div>
        )}
      </div>

      <div className={styles.grid}>
        <div className={styles.main}>
          <section className="card" aria-labelledby="history">
            <div className="card-head">
              <h2 id="history">Role history</h2>
            </div>
            <RoleHistory positions={person.positions} />
          </section>
          <EventHistory events={events} self={self} />
          <Badges badges={badges} share={self} />
          {children}
        </div>
        <div className={styles.side}>
          <Details details={person.details} now={now} />
          {person.private && <Private data={person.private} self={self} />}
          {person.activity && <Activity activity={person.activity} />}
          {person.checklists.length > 0 && <Checklists checklists={person.checklists} />}
        </div>
      </div>
    </>
  );
}
