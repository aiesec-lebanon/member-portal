import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { eventOffices } from "@/lib/data/events";

import { first, toInt } from "../../people/shared";
import { createEventAction } from "../actions";
import { EventForm } from "../EventForm";

export const metadata: Metadata = { title: "New event" };

export default async function NewEventPage(props: PageProps<"/app/events/new">) {
  const actor = await requireActor();
  const hosts = (await eventOffices(actor)).filter((o) => o.creates);
  if (hosts.length === 0) notFound();
  const lc = toInt(first((await props.searchParams).lc));
  const host = hosts.find((h) => h.id === lc) ?? hosts[0];

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/events">Events</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">New event</span>
          </nav>
          <h1 className="t-title">New event</h1>
          <p className="t-muted">
            {hosts.length > 1 ? "The host committee's members see it in Events; MC events reach everyone." : `${host.label}. Its members see it in Events and can add it to their calendar.`}
          </p>
        </div>
      </div>
      <EventForm
        action={createEventAction}
        values={{ title: "", kind: "SOCIAL", officeId: String(host.id), date: "", from: "18:00", endDate: "", to: "21:00", place: "", link: "", about: "" }}
        hosts={hosts}
        submit="Add event"
        cancel="/app/events"
      />
    </>
  );
}
