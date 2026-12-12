import type { Metadata } from "next";

import { requireActor } from "@/lib/auth/server";
import { growthAccess } from "@/lib/data/growth";

import { first } from "../people/shared";
import { Goals, Learning, NextTerm, Reviews } from "./parts";
import { tabOf, Tabs } from "./Tabs";

export const metadata: Metadata = { title: "Your growth" };

export default async function GrowthPage(props: PageProps<"/app/growth">) {
  const actor = await requireActor();
  const access = await growthAccess(actor, actor.personId);
  const tab = tabOf(first((await props.searchParams).tab));
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Your growth</h1>
          <p className="t-muted">Your goals for the term, your reviews, what you&apos;ve learned, and what you&apos;d like to do next.</p>
        </div>
      </div>
      <Tabs base="/app/growth" current={tab} next />
      {tab === "goals" && (
        <div className="max-w-3xl">
          <Goals viewer={actor} personId={actor.personId} name={null} />
        </div>
      )}
      {tab === "reviews" && (
        <div className="max-w-3xl">
          <Reviews access={access} personId={actor.personId} />
        </div>
      )}
      {tab === "learning" && <Learning viewer={actor} personId={actor.personId} />}
      {tab === "next" && <NextTerm viewer={actor} personId={actor.personId} access={access} name={null} />}
    </>
  );
}
