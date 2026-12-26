import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { committeeTeams, getMeeting, meetingOffices } from "@/lib/data/meetings";

import { first, toInt } from "../../people/shared";
import { createMeetingAction } from "../actions";
import { MeetingForm, type MeetingValues } from "../MeetingForm";
import { formValues } from "../shared";

export const metadata: Metadata = { title: "New meeting" };

export default async function NewMeetingPage(props: PageProps<"/app/meetings/new">) {
  const actor = await requireActor();
  const params = await props.searchParams;
  const offices = (await meetingOffices(actor)).filter((o) => o.runs);
  const office = offices.find((o) => o.id === toInt(first(params.lc))) ?? offices[0];
  if (!office) notFound();
  const from = first(params.from);
  // "Plan another like this" copies everything but the date.
  const copy = from && /^[0-9a-f-]{36}$/i.test(from) ? await getMeeting(actor, from) : null;
  const values: MeetingValues = copy?.officeId === office.id
    ? { ...formValues(copy), date: "" }
    : { title: "", kind: "TEAM", date: "", from: "18:00", to: "19:00", place: "", link: "", audience: "ALL", team: "", agenda: "" };

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={`/app/meetings?lc=${office.id}`}>Meetings</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">New meeting</span>
          </nav>
          <h1 className="t-title">New meeting</h1>
          <p className="t-muted">{office.label}. Everyone expected sees it in Meetings and can add it to their calendar.</p>
        </div>
      </div>
      <MeetingForm action={createMeetingAction.bind(null, office.id)} values={values} teams={await committeeTeams(actor, office.id)} repeatable submit="Plan meeting" cancel="/app/meetings" />
    </>
  );
}
