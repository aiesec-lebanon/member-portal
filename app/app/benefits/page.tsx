import { CircleCheck, Gift, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/Button";
import { hasBenefits } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { CATEGORIES, CATEGORY_KEYS, isCategory } from "@/lib/benefits/categories";
import { listOffers } from "@/lib/data/benefits";
import { cn } from "@/lib/utils";

import styles from "./benefits.module.css";
import { OfferCard } from "./OfferCard";

export const metadata: Metadata = { title: "Partner offers" };

const DONE = { saved: "Offer saved.", deleted: "Offer deleted." };

export default async function BenefitsPage(props: PageProps<"/app/benefits">) {
  const actor = await requireActor();
  if (!hasBenefits(actor)) notFound();

  const params = await props.searchParams;
  const { manage, current, expired } = await listOffers(actor);
  const category = isCategory(params.category) ? params.category : null;
  const shown = category ? current.filter((o) => o.category === category) : current;
  const present = CATEGORY_KEYS.filter((key) => current.some((o) => o.category === key));
  const done = params.done === "saved" || params.done === "deleted" ? DONE[params.done] : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Partner offers</h1>
          <p className="sub">Discounts from AIESEC in Lebanon&apos;s partners, for members who hold a position now.</p>
        </div>
        {manage && (
          <ButtonLink href="/app/benefits/new">
            <Plus className="ic" aria-hidden /> Add an offer
          </ButtonLink>
        )}
      </div>

      {done && (
        <div className={cn("alert alert-info", styles.notice)} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>{done}</p>
        </div>
      )}

      {present.length > 1 && (
        <nav className={cn("pill-nav", styles.filters)} aria-label="Categories">
          <Link href="/app/benefits" aria-current={category ? undefined : "page"}>
            All <span className={styles.count}>{current.length}</span>
          </Link>
          {present.map((key) => (
            <Link key={key} href={`/app/benefits?category=${key}`} aria-current={category === key ? "page" : undefined}>
              {CATEGORIES[key].label} <span className={styles.count}>{current.filter((o) => o.category === key).length}</span>
            </Link>
          ))}
        </nav>
      )}

      {shown.length > 0 ? (
        <div className={styles.grid}>
          {shown.map((offer) => (
            <OfferCard key={offer.id} offer={offer} manage={manage} />
          ))}
        </div>
      ) : (
        <div className={cn("card", styles.empty)}>
          <Gift className="ic" aria-hidden />
          <h2 className="t-h3">No offers right now</h2>
          <p>{manage ? "Add the first offer from a partner, and every member will see it here." : "New offers appear here as partners join."}</p>
          {manage && <ButtonLink href="/app/benefits/new">Add an offer</ButtonLink>}
        </div>
      )}

      {manage && expired.length > 0 && (
        <section className={styles.ended} aria-labelledby="ended-title">
          <h2 id="ended-title" className="t-h3">
            Ended
          </h2>
          <p>Members no longer see these. Change the end date to bring one back, or delete it.</p>
          <div className={styles.grid}>
            {expired.map((offer) => (
              <OfferCard key={offer.id} offer={offer} manage />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
