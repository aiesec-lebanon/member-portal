import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { growthAccess } from "@/lib/data/growth";
import { firstName } from "@/lib/format";

import { first, toInt } from "../../people/shared";
import { Goals, Learning, NextTerm, Reviews } from "../parts";
import { tabOf, Tabs } from "../Tabs";

export const metadata: Metadata = { title: "Growth" };

export default async function PersonGrowthPage(props: PageProps<"/app/growth/[personId]">) {
  const actor = await requireActor();
  const personId = toInt((await props.params).personId);
  if (!personId) notFound();
  if (personId === actor.personId) redirect("/app/growth");
  const access = await growthAccess(actor, personId);
  if (!access.read || !access.fullName) notFound();
  const tab = tabOf(first((await props.searchParams).tab));
  const name = firstName(access.fullName);
  const base = `/app/growth/${personId}`;
  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/reviews">Reviews</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{access.fullName}</span>
          </nav>
          <h1 className="t-title">{access.fullName}</h1>
          <p className="t-muted">
            Goals, reviews and learning. <Link href={`/app/people/${personId}`}>Open their page</Link>
          </p>
        </div>
      </div>
      <Tabs base={base} current={tab === "next" && !access.talent ? "goals" : tab} next={access.talent} />
      {tab === "reviews" ? (
        <div className="max-w-3xl">
          <Reviews access={access} personId={personId} />
        </div>
      ) : tab === "learning" ? (
        <Learning viewer={actor} personId={personId} />
      ) : tab === "next" && access.talent ? (
        <NextTerm viewer={actor} personId={personId} access={access} name={name} />
      ) : (
        <div className="max-w-3xl">
          <Goals viewer={actor} personId={personId} name={name} />
        </div>
      )}
    </>
  );
}
