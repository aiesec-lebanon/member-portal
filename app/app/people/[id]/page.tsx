import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { PersonView } from "@/components/app/PersonView";
import { Forbidden, isDirectoryLeader } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getPersonProfile } from "@/lib/data/profile";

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

  const crumbs = isDirectoryLeader(actor) && (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link href="/app/people">People</Link>
      <ChevronRight className="ic" aria-hidden />
      <span aria-current="page">{person.fullName}</span>
    </nav>
  );
  return <PersonView person={person} crumbs={crumbs} />;
}
