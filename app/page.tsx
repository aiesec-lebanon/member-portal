import { ArrowRight, CalendarDays, ChevronDown } from "lucide-react";
import Image from "next/image";
import { connection } from "next/server";
import type { CSSProperties } from "react";

import { Highlight } from "@/components/site/Highlight";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { photoFor } from "@/lib/content/photos";
import { getPublicContent } from "@/lib/data/content";
import { initials, publicOfficeLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

import styles from "./home.module.css";

const AVATARS = ["avatar-blue", "avatar-teal", ""];

export default async function HomePage() {
  await connection();
  const { sections, quotes, text } = await getPublicContent();
  const { STAT: stats, ACTIVITY: activities, PATH_STEP: steps, EVENT: events, FAQ: faq } = sections;

  const nav = [
    activities.length && { href: "#do", label: "What you'll do" },
    steps.length && { href: "#path", label: "Your path" },
    events.length && { href: "#events", label: "Events" },
    faq.length && { href: "#faq", label: "Questions" },
  ].filter((item): item is { href: string; label: string } => Boolean(item));

  return (
    <>
      <SiteHeader sections={nav} signIn />
      <main id="main">
        <section className={styles.hero}>
          <div className={cn("wrap", styles.heroGrid)}>
            <div className={styles.heroCopy}>
              <h1 className="t-display">
                <Highlight text={text["home.heroTitle"]} />
              </h1>
              <p className={cn("t-lead", styles.lead)}>{text["home.heroLead"]}</p>
              <div className={styles.heroActions}>
                <ButtonLink href="/apply" size="lg">
                  Apply now <ArrowRight className="ic" aria-hidden />
                </ButtonLink>
              </div>
              {text["apply.round"] && (
                <p className={styles.round}>
                  <span className={styles.dot} aria-hidden="true" />
                  {text["apply.round"]}
                </p>
              )}
            </div>
            {/* The tiles crop: 520px tall, so a 16:9 photo shows 924px wide (448px in the half tiles). */}
            <div className={styles.tiles} aria-hidden="true">
              <div className={cn(styles.tile, styles.tileA)}>
                <Image src="/images/site/speaker.webp" alt="" width={1280} height={720} sizes="(max-width: 480px) 430px, (max-width: 900px) 100vw, 924px" priority />
              </div>
              <div className={cn(styles.tile, styles.tileB)}>
                <Image src="/images/site/audience.webp" alt="" width={1280} height={720} sizes="924px" />
              </div>
              <div className={cn(styles.tile, styles.tileC)}>
                <div>
                  <Image src="/images/site/classroom.webp" alt="" width={1280} height={720} sizes="448px" />
                </div>
                <div>
                  <Image src="/images/site/community.webp" alt="" width={1280} height={720} sizes="448px" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {stats.length > 0 && (
          <section className={styles.facts} aria-label="AIESEC in Lebanon in numbers">
            <div className={cn("wrap", styles.factsGrid)} style={{ "--n": Math.min(stats.length, 4) } as CSSProperties}>
              {stats.map((s) => (
                <div key={s.id} className={styles.fact}>
                  <span className="t-stat">{s.title}</span>
                  <p>{s.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {activities.length > 0 && (
          <section className={styles.block} id="do" aria-labelledby="do-title">
            <div className="wrap">
              <div className={styles.blockHead}>
                <h2 id="do-title" className="t-title">
                  {text["home.doTitle"]}
                </h2>
                <p>{text["home.doLead"]}</p>
              </div>
              <div className={cn(styles.do, activities.length === 3 && styles.doThree)}>
                {activities.map((a) => {
                  const photo = photoFor(a.image);
                  // Cards are 300px tall in a 1200px row, so a photo can show wider than its column.
                  const shown = photo && Math.ceil(Math.max(1200 / activities.length, (300 * photo.width) / photo.height));
                  return (
                    <article key={a.id}>
                      {photo && (
                        <div className="photo">
                          <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes={`(max-width: 900px) 100vw, ${shown}px`} />
                        </div>
                      )}
                      <h3 className="t-h3">{a.title}</h3>
                      <p>{a.body}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {steps.length > 0 && (
          <section className={styles.block} id="path" aria-labelledby="path-title">
            <div className="wrap">
              <div className={styles.blockHead}>
                <h2 id="path-title" className="t-title">
                  {text["home.pathTitle"]}
                </h2>
                <p>{text["home.pathLead"]}</p>
              </div>
              <ol className={styles.path}>
                {steps.map((s) => (
                  <li key={s.id} className={styles.step}>
                    <div>
                      <h3>{s.title}</h3>
                      <p>{s.body}</p>
                    </div>
                    <span className={styles.when}>{s.note}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {events.length > 0 && (
          <section className={styles.block} id="events" aria-labelledby="events-title">
            <div className="wrap">
              <div className={styles.blockHead}>
                <h2 id="events-title" className="t-title">
                  {text["home.eventsTitle"]}
                </h2>
                <p>{text["home.eventsLead"]}</p>
              </div>
              <div className={styles.events}>
                {events.map((e) => {
                  const photo = photoFor(e.image);
                  return (
                    <article key={e.id} className="card">
                      {photo && (
                        <div className="photo">
                          <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 900px) 100vw, 33vw" />
                        </div>
                      )}
                      <div className={styles.eventBody}>
                        <h3 className="t-h3">{e.title}</h3>
                        <p className={styles.when}>
                          <CalendarDays className="ic" aria-hidden />
                          {e.note}
                        </p>
                        <p>{e.body}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {quotes.length > 0 && (
          <section className={styles.block} id="stories" aria-labelledby="stories-title">
            <div className="wrap">
              <div className={styles.blockHead}>
                <h2 id="stories-title" className="t-title">
                  {text["home.quotesTitle"]}
                </h2>
              </div>
              <div className={styles.stories}>
                {quotes.map((q, i) => (
                  <figure key={q.id} className={cn("card", styles.story)}>
                    <blockquote>{q.quote}</blockquote>
                    <figcaption>
                      <span className={cn("avatar", AVATARS[i % AVATARS.length])} aria-hidden="true">
                        {initials(q.displayName)}
                      </span>
                      <span>
                        <strong>{q.displayName}</strong>
                        {q.role}
                        {q.office && `, ${publicOfficeLabel(q.office)}`}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {faq.length > 0 && (
          <section className={styles.block} id="faq" aria-labelledby="faq-title">
            <div className={cn("wrap", styles.faq)}>
              <h2 id="faq-title" className="t-title">
                {text["home.faqTitle"]}
              </h2>
              <div>
                {faq.map((f, i) => (
                  <details key={f.id} open={i === 0}>
                    <summary>
                      {f.title}
                      <ChevronDown className="ic" aria-hidden />
                    </summary>
                    <p>{f.body}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="wrap">
          <section className={styles.cta} aria-labelledby="cta-title">
            <div className={styles.ctaCopy}>
              <h2 id="cta-title">{text["home.ctaTitle"]}</h2>
              <p>{text["home.ctaLead"]}</p>
              <ButtonLink href="/apply" variant="on-brand" size="lg">
                Apply now <ArrowRight className="ic" aria-hidden />
              </ButtonLink>
            </div>
            <div className={styles.human} aria-hidden="true">
              <Image src="/brand/aiesec-human-white.svg" alt="" width={529} height={933} unoptimized />
            </div>
          </section>
        </div>
      </main>
      <SiteFooter tagline={text["footer.tagline"]} contactEmail={text["site.contactEmail"]} />
    </>
  );
}
