import { ExternalLink, Pencil } from "lucide-react";

import { ButtonLink } from "@/components/ui/Button";
import { dayMonthUtc, shortDate } from "@/lib/format";
import { AUDIENCES } from "@/lib/meetings/defaults";

import s from "../engagement.module.css";

type Post = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  audience: keyof typeof AUDIENCES;
  team: string | null;
  endsOn: Date;
  createdAt: Date;
  committee: string;
  author: string | null;
  canEdit?: boolean;
};

export function Post({ post: a, past = false, heading: H = "h2" }: { post: Post; past?: boolean; heading?: "h2" | "h3" }) {
  return (
    <article className={`card ${s.post} ${past ? s.past : ""}`}>
      <H>{a.title}</H>
      <p>{a.body}</p>
      <div className={s.postFoot}>
        <span className={s.postMeta}>
          <span>
            {a.committee}
            {a.audience !== "ALL" && `, ${a.audience === "TEAM" ? a.team : "leaders"}`}
          </span>
          <span>
            {a.author ? `${a.author}, ` : ""}
            {shortDate(a.createdAt)}
          </span>
          {a.canEdit && <span>{past ? "Ended" : "Shown until"} {dayMonthUtc(a.endsOn)}</span>}
        </span>
        <span className={s.headActions}>
          {a.link && (
            <a href={a.link} target="_blank" rel="noopener noreferrer">
              Open link<span className="sr-only"> (opens in a new tab)</span> <ExternalLink className="ic" aria-hidden />
            </a>
          )}
          {a.canEdit && (
            <ButtonLink href={`/app/announcements/${a.id}`} variant="ghost" size="sm">
              <Pencil className="ic" aria-hidden />
              Edit<span className="sr-only"> {a.title}</span>
            </ButtonLink>
          )}
        </span>
      </div>
    </article>
  );
}
