import { CircleCheck, Megaphone } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { announceOffices, listAnnouncements } from "@/lib/data/announcements";

import { first } from "../people/shared";
import s from "../engagement.module.css";
import { Post } from "./Post";

export const metadata: Metadata = { title: "Announcements" };

const DONE: Record<string, string> = { posted: "Announcement posted.", saved: "Announcement saved.", deleted: "Announcement deleted." };

export default async function AnnouncementsPage(props: PageProps<"/app/announcements">) {
  const actor = await requireActor();
  const [{ active, past }, offices, params] = await Promise.all([listAnnouncements(actor), announceOffices(actor), props.searchParams]);
  const done = DONE[first(params.done) ?? ""];

  return (
    <>
      <div className="page-head">
        <h1 className="t-title">Announcements</h1>
        {offices.length > 0 && (
          <ButtonLink href="/app/announcements/new">
            <Megaphone className="ic" aria-hidden />
            New announcement
          </ButtonLink>
        )}
      </div>

      {done && (
        <div className="alert alert-info" role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>{done}</p>
        </div>
      )}

      <div className={s.posts}>
        {active.length === 0 && <p className="card t-muted card-pad">Nothing to announce right now.</p>}
        {active.map((a) => (
          <Post key={a.id} post={a} />
        ))}
      </div>

      {past.length > 0 && (
        <>
          <h2 className={s.section}>Ended</h2>
          <div className={s.posts}>
            {past.map((a) => (
              <Post key={a.id} post={a} past heading="h3" />
            ))}
          </div>
        </>
      )}
    </>
  );
}
