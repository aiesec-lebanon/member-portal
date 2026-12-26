import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { hasDirectory, isDirectoryLeader } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";

import { ListView } from "./ListView";
import { first } from "./shared";
import { TeamsView } from "./TeamsView";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage(props: PageProps<"/app/people">) {
  const actor = await requireActor();
  if (!hasDirectory(actor)) notFound();
  const params = await props.searchParams;
  if (isDirectoryLeader(actor) && first(params.view) === "list") return <ListView actor={actor} params={params} />;
  return <TeamsView actor={actor} params={params} />;
}
