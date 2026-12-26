import { ChevronDown, Share2 } from "lucide-react";
import Link from "next/link";

import { BadgeHex } from "@/lib/engagement/badge-art";
import type { Badge, NextBadge } from "@/lib/engagement/badges";

import styles from "./person-view.module.css";

export function Badges({ badges, next = [], share = false }: { badges: Badge[]; next?: NextBadge[]; share?: boolean }) {
  if (badges.length === 0 && next.length === 0) return null;
  return (
    <section className="card" aria-labelledby="badges">
      <div className="card-head">
        <h2 id="badges">Badges</h2>
      </div>
      {badges.length > 0 && (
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
      )}
      {next.length > 0 && (
        <details className={styles.next} open={badges.length === 0}>
          <summary>
            Still to earn <span>{next.length}</span>
            <ChevronDown className="ic" aria-hidden />
          </summary>
          <ul className={styles.badges}>
            {next.map((b) => (
              <li key={b.key} className={styles.locked}>
                <BadgeHex badge={b} size={48} />
                <strong>{b.label}</strong>
                <small>{b.detail}</small>
                <span className={styles.progress}>
                  {b.have} of {b.need}
                  <progress value={b.have} max={b.need} aria-hidden />
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
