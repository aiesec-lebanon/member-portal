import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/app/SelectNav";
import { requireActor } from "@/lib/auth/server";
import { announceOffices, announceTeams } from "@/lib/data/announcements";
import { beirutDay } from "@/lib/format";

import { first, toInt } from "../../people/shared";
import { createAnnouncementAction } from "../actions";
import { AnnouncementForm } from "../AnnouncementForm";

export const metadata: Metadata = { title: "New announcement" };

const DAY = 86_400_000;

export default async function NewAnnouncementPage(props: PageProps<"/app/announcements/new">) {
  const actor = await requireActor();
  const offices = await announceOffices(actor);
  const params = await props.searchParams;
  const office = offices.find((o) => o.id === toInt(first(params.lc))) ?? offices[0];
  if (!office) notFound();
  const endsOn = new Date(beirutDay(new Date()).getTime() + 14 * DAY).toISOString().slice(0, 10);

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/announcements">Announcements</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">New announcement</span>
          </nav>
          <h1 className="t-title">New announcement</h1>
          <p className="t-muted">It shows on Home for the people it&apos;s for, matched to the roles they hold when they look.</p>
        </div>
        {offices.length > 1 && (
          <SelectNav label="Committee" value={`/app/announcements/new?lc=${office.id}`} options={offices.map((o) => ({ href: `/app/announcements/new?lc=${o.id}`, label: o.label }))} />
        )}
      </div>
      <AnnouncementForm
        key={office.id}
        action={createAnnouncementAction.bind(null, office.id)}
        values={{ title: "", body: "", link: "", audience: "ALL", team: "", endsOn }}
        teams={await announceTeams(actor, office.id)}
        submit={offices.length > 1 ? `Post to ${office.label}` : "Post"}
      />
    </>
  );
}
