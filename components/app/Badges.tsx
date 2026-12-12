import { Award, CalendarCheck, Clock, HandHeart, Handshake, MessagesSquare, NotebookPen, Sprout } from "lucide-react";

import type { Badge } from "@/lib/engagement/badges";

import styles from "./person-view.module.css";

const ICONS: Record<string, typeof Award> = {
  welcome: Sprout,
  meetings: CalendarCheck,
  hours: Clock,
  recognised: HandHeart,
  buddy: Handshake,
  interviewer: MessagesSquare,
  handover: NotebookPen,
  terms: Award,
};

export function Badges({ badges }: { badges: Badge[] }) {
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
