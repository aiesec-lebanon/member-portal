import { CalendarClock, Coffee, Dumbbell, ExternalLink, GraduationCap, MapPin, Plane, ShoppingBag, Wrench } from "lucide-react";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import { CATEGORIES, type OfferCategory } from "@/lib/benefits/categories";
import type { OfferView } from "@/lib/data/benefits";
import { officeLabel, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import styles from "./benefits.module.css";
import { CategoryPhoto } from "./CategoryPhoto";
import { CopyCode } from "./CopyCode";

const ICONS: Record<OfferCategory, typeof Coffee> = {
  FOOD: Coffee,
  LEARNING: GraduationCap,
  TRAVEL: Plane,
  HEALTH: Dumbbell,
  SHOPPING: ShoppingBag,
  SERVICES: Wrench,
};

export function OfferCard({ offer, manage }: { offer: OfferView; manage: boolean }) {
  const category = CATEGORIES[offer.category];
  const Icon = ICONS[offer.category];
  return (
    <article className={cn("card", styles.offer)} aria-labelledby={`offer-${offer.id}`}>
      <div className={cn(styles.art, styles[offer.category])}>
        <Icon className="ic" aria-hidden />
        <CategoryPhoto src={category.image} />
      </div>
      <div className={styles.body}>
        <p className={styles.partner}>{offer.partner}</p>
        <h2 id={`offer-${offer.id}`}>{offer.title}</h2>
        {offer.details && <p className={styles.details}>{offer.details}</p>}
        {(offer.expiresOn || offer.office) && (
          <div className={styles.meta}>
            {offer.expiresOn && (
              <span className="tag tag-neutral">
                <CalendarClock className="ic" aria-hidden />
                Until {shortDate(offer.expiresOn)}
              </span>
            )}
            {offer.office && (
              <span className="tag tag-blue">
                <MapPin className="ic" aria-hidden />
                {officeLabel(offer.office)} only
              </span>
            )}
          </div>
        )}
        <div className={styles.redeem}>
          {offer.code && (
            <div className={styles.codeRow}>
              <span className="sr-only">Code:</span>
              <span className={styles.code}>{offer.code}</span>
              <CopyCode code={offer.code} />
            </div>
          )}
          <p>{offer.howToRedeem}</p>
        </div>
        {offer.link && (
          <a className={styles.link} href={offer.link} target="_blank" rel="noopener noreferrer">
            Visit {offer.partner}
            <ExternalLink className="ic" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
        {manage && (
          <div className={styles.manage}>
            <span>
              Changed {shortDate(offer.updatedAt)}
              {offer.updatedBy && ` by ${offer.updatedBy.fullName}`}
            </span>
            <Link href={`/app/benefits/${offer.id}`} className={buttonClass({ variant: "secondary", size: "sm" })} aria-label={`Edit ${offer.title}`}>
              Edit
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
