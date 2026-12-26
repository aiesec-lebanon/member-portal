import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/site/SiteHeader";
import { buttonClass } from "@/components/ui/Button";
import { type GuideFeature, guideFor, SHOT_WIDTH } from "@/lib/guides";
import { GUIDE_ROLES, guideRole } from "@/lib/guides/roles";

import styles from "../how-it-works.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDE_ROLES.map((r) => ({ role: r.slug }));
}

export async function generateMetadata(props: PageProps<"/how-it-works/[role]">): Promise<Metadata> {
  const role = guideRole((await props.params).role);
  return role ? { title: `${role.name} guide`, description: role.blurb } : {};
}

function Heading({ feature }: { feature: GuideFeature }) {
  return (
    <h3>
      {feature.title}
      {feature.only && <span className="tag tag-blue">{feature.only}</span>}
    </h3>
  );
}

function Highlights({ feature }: { feature: GuideFeature }) {
  if (feature.highlights.length === 0) return null;
  return (
    <ul className={styles.highlights}>
      {feature.highlights.map((h) => (
        <li key={h.title}>
          <strong>{h.title}</strong>
          {h.body}
        </li>
      ))}
    </ul>
  );
}

export default async function RoleGuidePage(props: PageProps<"/how-it-works/[role]">) {
  const guide = guideFor((await props.params).role);
  if (!guide) notFound();

  return (
    <>
      <SiteHeader back />
      <main id="main">
        <section className={styles.hero}>
          <div className="wrap">
            <p className={styles.crumb}>
              <Link href="/how-it-works">How it works</Link>
            </p>
            <p className={styles.printOnly}>AIESEC in Lebanon member portal</p>
            <h1 className="t-title">{guide.name}</h1>
            <p className="t-lead">{guide.blurb}</p>
            <div className={styles.actions}>
              <a className={buttonClass({})} href={`/guides/${guide.slug}.pdf`} download>
                Download PDF
              </a>
              <Link className={buttonClass({ variant: "ghost" })} href="/signin">
                Member sign in
              </Link>
            </div>
          </div>
        </section>
        <nav className={styles.areaNav} aria-label="Parts of this guide">
          <ol className="wrap">
            {guide.areas.map((a) => (
              <li key={a.key}>
                <a href={`#${a.key}`}>{a.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className={`wrap ${styles.guide}`}>
          {guide.areas.map((area) => {
            const listed = area.features.filter((f) => !f.shot);
            return (
              <section key={area.key} id={area.key} className={styles.area} aria-labelledby={`${area.key}-title`}>
                <h2 id={`${area.key}-title`}>{area.title}</h2>
                {area.features.map(
                  (f) =>
                    f.shot && (
                      <article key={f.id} id={f.id} className={styles.feature}>
                        <div className={styles.text}>
                          <Heading feature={f} />
                          <p>{f.body}</p>
                          <Highlights feature={f} />
                        </div>
                        <figure className={styles.shot}>
                          <Image src={f.shot.src} alt={`${f.title}, with example data`} width={SHOT_WIDTH} height={f.shot.height} sizes="(max-width: 900px) 100vw, 700px" />
                        </figure>
                      </article>
                    ),
                )}
                {listed.length > 0 && (
                  <ul className={styles.cards}>
                    {listed.map((f) => (
                      <li key={f.id} id={f.id} className={styles.card}>
                        <Heading feature={f} />
                        <p>{f.body}</p>
                        <Highlights feature={f} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
          <p className={styles.note}>
            Screens show example data. Each role starts with the rights shown here; the MCVP or MCM IM can change them, so your committee may differ.
          </p>
        </div>
      </main>
    </>
  );
}
