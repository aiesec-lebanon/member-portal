import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { groupByTerm, RoleHistory } from "@/components/app/RoleHistory";
import { Forbidden, isDirectoryLeader } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getPersonProfile } from "@/lib/data/profile";
import { initials, monthYear, officeLabel } from "@/lib/format";

import styles from "./person.module.css";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage(props: PageProps<"/app/people/[id]">) {
  const actor = await requireActor();
  const personId = Number((await props.params).id);
  if (!Number.isSafeInteger(personId) || personId <= 0) notFound();

  // Someone the actor may not see looks the same as someone who doesn't exist.
  const person = await getPersonProfile(actor, personId).catch((error: unknown) => {
    if (error instanceof Forbidden) notFound();
    throw error;
  });
  if (!person) notFound();

  const lead = person.positions.find((p) => p.current);
  const starts = person.positions.flatMap((p) => (p.startsOn ? [p.startsOn.getTime()] : []));
  const since = starts.length ? monthYear(new Date(Math.min(...starts))) : null;
  const terms = groupByTerm(person.positions).length;

  return (
    <>
      {isDirectoryLeader(actor) && (
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/app/people">People</Link>
          <ChevronRight className="ic" aria-hidden />
          <span aria-current="page">{person.fullName}</span>
        </nav>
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
              {since && <span className="tag tag-neutral">Member since {since}</span>}
              <span className="tag tag-neutral">EXPA {person.id}</span>
            </div>
          </div>
        </div>
      </div>

      <section className="card max-w-3xl" aria-labelledby="history">
        <div className="card-head">
          <h2 id="history">Role history</h2>
          <span className="t-sm t-muted">{terms === 1 ? "1 term" : `${terms} terms`}, from GIS</span>
        </div>
        <RoleHistory positions={person.positions} />
      </section>
    </>
  );
}
