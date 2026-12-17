import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { getMeeting } from "@/lib/data/meetings";
import { AUDIENCES } from "@/lib/meetings/defaults";

import { updateMeetingAction } from "../../actions";
import { MeetingForm } from "../../MeetingForm";
import { formValues } from "../../shared";

export const metadata: Metadata = { title: "Edit meeting" };

export default async function EditMeetingPage(props: PageProps<"/app/meetings/[id]/edit">) {
  const actor = await requireActor();
  const { id } = await props.params;
  const meeting = /^[0-9a-f-]{36}$/i.test(id) ? await getMeeting(actor, id) : null;
  if (!meeting?.canEdit) notFound();
  const expected = meeting.audience === "TEAM" ? `${meeting.team} team` : AUDIENCES[meeting.audience].toLowerCase();

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={`/app/meetings?lc=${meeting.officeId}`}>Meetings</Link>
            <ChevronRight className="ic" aria-hidden />
            <Link href={`/app/meetings/${meeting.id}`}>{meeting.title}</Link>
          </nav>
          <h1 className="t-title">Edit meeting</h1>
        </div>
      </div>
      <MeetingForm
        action={updateMeetingAction.bind(null, meeting.id)}
        values={formValues(meeting)}
        teams={[]}
        fixedAudience={expected}
        laterInSeries={Boolean(meeting.series && meeting.series.number < meeting.series.of)}
        submit="Save changes"
        cancel={`/app/meetings/${meeting.id}`}
      />
    </>
  );
}
