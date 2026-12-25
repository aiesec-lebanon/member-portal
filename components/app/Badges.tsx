import { Share2 } from "lucide-react";
import Link from "next/link";

import { BadgeHex } from "@/lib/engagement/badge-art";
import type { Badge } from "@/lib/engagement/badges";

import styles from "./person-view.module.css";

export function Badges({ badges, share = false }: { badges: Badge[]; share?: boolean }) {
  if (badges.length === 0) return null;
  return (
    <section className="card" aria-labelledby="badges">
      <div className="card-head">
        <h2 id="badges">Badges</h2>
      </div>
      <ul className={styles.badges}>
        {badges.map((b) => (
          <li key={b.key}>
            <BadgeHex badge={b} size={48} />
            <strong>{b.label}</strong>
            <small>{b.detail}</small>
            {share && (
              <Link href={`/app/profile/badges/${b.key}`} className={styles.badgeShare}>
                <Share2 className="ic" aria-hidden />
                Share<span className="sr-only"> {b.label}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
