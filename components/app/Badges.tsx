import { Award, CalendarCheck, Clock, HandHeart, Handshake, MessagesSquare, NotebookPen, Presentation, Share2, Sprout, Ticket } from "lucide-react";
import Link from "next/link";

import type { Badge } from "@/lib/engagement/badges";

import styles from "./person-view.module.css";

const ICONS: Record<string, typeof Award> = {
  welcome: Sprout,
  meetings: CalendarCheck,
  hours: Clock,
  events: Ticket,
  organiser: Presentation,
  recognised: HandHeart,
  buddy: Handshake,
  interviewer: MessagesSquare,
  handover: NotebookPen,
  terms: Award,
};

export function Badges({ badges, share = false }: { badges: Badge[]; share?: boolean }) {
  if (badges.length === 0) return null;
  return (
    <section className="card" aria-labelledby="badges">
      <div className="card-head">
        <h2 id="badges">Badges</h2>
      </div>
      <ul className={styles.badges}>
        {badges.map((b) => {
          const Icon = ICONS[b.key] ?? Award;
          return (
            <li key={b.key}>
              <span aria-hidden="true">
                <Icon className="ic" />
              </span>
              <strong>{b.label}</strong>
              <small>{b.detail}</small>
              {share && (
                <Link href={`/app/profile/badges/${b.key}`} className={styles.badgeShare}>
                  <Share2 className="ic" aria-hidden />
                  Share<span className="sr-only"> {b.label}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
