import { CircleCheck, Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { groupByTerm, RoleHistory } from "@/components/app/RoleHistory";
import { ButtonLink } from "@/components/ui/Button";
import type { PersonProfile } from "@/lib/data/profile";
import { initials, monthYear, officeLabel } from "@/lib/format";

import styles from "./person-view.module.css";

// One person's record. The same view serves "Your profile" and a leader opening someone from People.
export function PersonView({ person, crumbs, editable = false, saved = false }: { person: PersonProfile; crumbs?: ReactNode; editable?: boolean; saved?: boolean }) {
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

      <section className="card max-w-3xl" aria-labelledby="history">
        <div className="card-head">
          <h2 id="history">Role history</h2>
          <span className="t-sm t-muted">{termCount}, from GIS</span>
        </div>
        <RoleHistory positions={person.positions} />
      </section>
    </>
  );
}
