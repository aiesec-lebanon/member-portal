import { ChevronRight, HandHeart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { PersonView } from "@/components/app/PersonView";
import { ButtonLink } from "@/components/ui/Button";
import { Forbidden, isDirectoryLeader } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { badgesOf } from "@/lib/data/badges";
import { personCases } from "@/lib/data/cases";
import { personCheckIns } from "@/lib/data/checkins";
import { eventsOf } from "@/lib/data/events";
import { growthSummary } from "@/lib/data/growth-summary";
import { personPolicies } from "@/lib/data/policies";
import { getPersonProfile } from "@/lib/data/profile";
import { personRecognition, recognisable } from "@/lib/data/recognition";
import { firstName } from "@/lib/format";

import { Wall } from "../../recognition/Wall";
import { CheckIns } from "./CheckIns";
import { Cases, Policies } from "./Compliance";
import { Growth } from "./Growth";

export const metadata: Metadata = { title: "Profile" };

export default async function PersonPage(props: PageProps<"/app/people/[id]">) {
  const actor = await requireActor();
  const personId = Number((await props.params).id);
  if (!Number.isSafeInteger(personId) || personId <= 0) notFound();
  if (personId === actor.personId) redirect("/app/profile");

  // Someone the actor may not see looks the same as someone who doesn't exist.
  const person = await getPersonProfile(actor, personId).catch((error: unknown) => {
    if (error instanceof Forbidden) notFound();
    throw error;
  });
  if (!person) notFound();
  const [badges, events, recognition, groups, checkIns, growth, policies, cases] = await Promise.all([
    badgesOf(personId),
    eventsOf(actor, personId),
    personRecognition(actor, personId),
    recognisable(actor),
    personCheckIns(actor, personId),
    growthSummary(actor, personId),
    personPolicies(actor, personId),
    personCases(actor, personId),
  ]);
  const canRecognise = groups.some((g) => g.people.some((p) => p.id === personId));
  const name = firstName(person.fullName);

  const crumbs = isDirectoryLeader(actor) && (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/app/people">People</Link>
      <ChevronRight className="ic" aria-hidden />
      <span aria-current="page">{person.fullName}</span>
    </nav>
  );
  return (
    <PersonView
      person={person}
      crumbs={crumbs}
      badges={badges}
      events={events}
      aside={
        <>
          {checkIns && <CheckIns personId={personId} firstName={name} data={checkIns} />}
          {policies && <Policies data={policies} />}
        </>
      }
    >
      {(recognition.length > 0 || canRecognise) && (
        <section className="card" aria-labelledby="recognition">
          <div className="card-head">
            <h2 id="recognition">Recognition</h2>
            {canRecognise && (
              <ButtonLink href={`/app/recognition?to=${personId}`} variant="ghost" size="sm">
                <HandHeart className="ic" aria-hidden />
                Recognise {name}
              </ButtonLink>
            )}
          </div>
          <Wall items={recognition} empty={`Nobody has recognised ${name} yet.`} />
        </section>
      )}
      <Growth personId={personId} firstName={name} data={growth} />
      {cases && <Cases data={cases} />}
    </PersonView>
  );
}
