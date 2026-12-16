import type { Metadata } from "next";

import { PersonView } from "@/components/app/PersonView";
import { requireActor } from "@/lib/auth/server";
import { badgesOf } from "@/lib/data/badges";
import { eventsOf } from "@/lib/data/events";
import { getMyProfile } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Your profile" };

export default async function ProfilePage(props: PageProps<"/app/profile">) {
  const actor = await requireActor();
  const [me, badges, events, params] = await Promise.all([getMyProfile(actor), badgesOf(actor.personId), eventsOf(actor, actor.personId), props.searchParams]);
  return <PersonView person={me} self editable={actor.standing === "current"} saved={params.done === "saved"} badges={badges} events={events} />;
}
