import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { hasAny, NO_RIGHTS } from "@/lib/access/rights";
import { requireActor } from "@/lib/auth/server";
import { listRounds, pickRound, recruitingOffices } from "@/lib/data/recruitment/board";

import { first, toInt } from "../people/shared";
import { LcBoard } from "./LcBoard";
import { NationalBoard } from "./NationalBoard";

export const metadata: Metadata = { title: "Recruitment" };

export default async function RecruitmentPage(props: PageProps<"/app/recruitment">) {
  const actor = await requireActor();
  const rights = actor.rights ?? NO_RIGHTS;
  if (!hasAny(rights.see)) {
    if (hasAny(rights.interview)) redirect("/app/recruitment/interviews");
    notFound();
  }
  const params = await props.searchParams;
  const rounds = await listRounds();
  const round = pickRound(rounds, first(params.round), new Date());
  const lc = first(params.lc);

  if (rights.see === "all" && !lc) return <NationalBoard actor={actor} rounds={rounds} round={round} />;
  const offices = await recruitingOffices(actor);
  const officeId = lc === "none" && rights.see === "all" ? null : (offices.find((o) => o.id === toInt(lc))?.id ?? offices[0]?.id);
  if (officeId === undefined) notFound();
  return <LcBoard actor={actor} rounds={rounds} round={round} officeId={officeId} offices={offices} params={params} />;
}
