import { ChevronRight, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { announceTeams, getAnnouncement } from "@/lib/data/announcements";

import { deleteAnnouncementAction, updateAnnouncementAction } from "../actions";
import { AnnouncementForm } from "../AnnouncementForm";

export const metadata: Metadata = { title: "Edit announcement" };

export default async function EditAnnouncementPage(props: PageProps<"/app/announcements/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const a = await getAnnouncement(actor, id);
  if (!a) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/announcements">Announcements</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Edit</span>
          </nav>
          <h1 className="t-title">Edit announcement</h1>
          <p className="t-muted">{a.committee}</p>
        </div>
        <form action={deleteAnnouncementAction.bind(null, a.id)}>
          <button type="submit" className={buttonClass({ variant: "secondary" })}>
            <Trash2 className="ic" aria-hidden />
            Delete
          </button>
        </form>
      </div>
      <AnnouncementForm
        action={updateAnnouncementAction.bind(null, a.id)}
        values={{ title: a.title, body: a.body, link: a.link ?? "", audience: a.audience, team: a.team ?? "", endsOn: a.endsOn.toISOString().slice(0, 10) }}
        teams={await announceTeams(actor, a.officeId)}
        submit="Save"
      />
    </>
  );
}
