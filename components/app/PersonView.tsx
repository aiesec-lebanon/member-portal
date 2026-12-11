import { CircleCheck, Lock, Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { groupByTerm, RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink } from "@/components/ui/Button";
import type { PersonDetailsView, PersonPrivate, PersonProfile } from "@/lib/data/profile";
import { birthdayWithAge, initials, monthYear, officeLabel, shortDate } from "@/lib/format";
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
        {d && <span className="t-sm t-muted">Updated {shortDate(d.updatedAt)}</span>}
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

function Private({ data, self }: { data: PersonPrivate; self: boolean }) {
  const note = (
    <p className={styles.private}>
      <Lock className="ic" aria-hidden /> {self ? "Only your president and people leads see this." : "Only presidents and people leads see this."}
    </p>
  );
  const e = data.emergency;
  return (
    <>
      <section className="card" aria-labelledby="emergency">
        <div className="card-head">
          <h2 id="emergency">Emergency contact</h2>
        </div>
        <dl className={styles.facts}>
          {e ? (
            <>
              <Fact label="Name">{e.relation ? `${e.name}, ${e.relation}` : e.name}</Fact>
              <Fact label="Phone">{phoneLink(e.phone)}</Fact>
            </>
          ) : (
            <Fact label="Contact">{null}</Fact>
          )}
        </dl>
        {note}
      </section>
      {!self && (
        <section className="card" aria-labelledby="activity">
          <div className="card-head">
            <h2 id="activity">Activity</h2>
          </div>
          <dl className={styles.facts}>
            <Fact label="Last signed in">{data.lastSignIn ? shortDate(data.lastSignIn) : "Not signed in yet"}</Fact>
          </dl>
          {note}
        </section>
      )}
    </>
  );
}

// One person's record. The same view serves "Your profile" and a leader opening someone from People.
export function PersonView({
  person,
  crumbs,
  self = false,
  editable = false,
  saved = false,
}: {
  person: PersonProfile;
  crumbs?: ReactNode;
  self?: boolean;
  editable?: boolean;
  saved?: boolean;
}) {
  const now = new Date();
  const lead = person.positions.find((p) => p.current);
  const starts = person.positions.flatMap((p) => (p.startsOn ? [p.startsOn.getTime()] : []));
  const since = starts.length ? monthYear(new Date(Math.min(...starts))) : null;
  const terms = groupByTerm(person.positions).length;
  const termCount = terms === 1 ? "1 term" : `${terms} terms`;

  return (
    <>
      {crumbs}
      {saved && (
        <div className={`alert alert-info ${styles.notice}`} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Your details are saved.</p>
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
              {lead?.function && <span className="tag tag-teal">{lead.function} team</span>}
              {since && <span className="tag tag-neutral">Member since {since}</span>}
              <span className="tag tag-neutral">{termCount}</span>
              <span className="tag tag-neutral">EXPA {person.id}</span>
            </div>
          </div>
        </div>
        {editable && (
          <ButtonLink href="/app/profile/details" variant="secondary">
            <Pencil className="ic" aria-hidden /> Edit your details
          </ButtonLink>
        )}
      </div>

      <div className={styles.grid}>
        <section className="card" aria-labelledby="history">
          <div className="card-head">
            <h2 id="history">Role history</h2>
            <span className="t-sm t-muted">{termCount}, from GIS</span>
          </div>
          <RoleHistory positions={person.positions} />
        </section>
        <div className={styles.side}>
          <Details details={person.details} now={now} />
          {person.private && <Private data={person.private} self={self} />}
        </div>
      </div>
    </>
  );
}
