import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { eventOffices, getEvent } from "@/lib/data/events";

import { updateEventAction } from "../../actions";
import { EventForm } from "../../EventForm";
import { formValues } from "../../shared";

export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage(props: PageProps<"/app/events/[id]/edit">) {
  const actor = await requireActor();
  const { id } = await props.params;
  const event = /^[0-9a-f-]{36}$/i.test(id) ? await getEvent(actor, id) : null;
  if (!event?.canEdit) notFound();
  const hosts = (await eventOffices(actor)).filter((o) => o.creates || o.id === event.officeId);

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/events">Events</Link>
            <ChevronRight className="ic" aria-hidden />
            <Link href={`/app/events/${event.id}`}>{event.title}</Link>
          </nav>
          <h1 className="t-title">Edit event</h1>
        </div>
      </div>
      <EventForm action={updateEventAction.bind(null, event.id)} values={formValues(event)} hosts={hosts} submit="Save changes" cancel={`/app/events/${event.id}`} />
    </>
  );
}
