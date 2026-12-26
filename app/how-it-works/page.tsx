import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/site/SiteHeader";
import { GUIDE_ROLES } from "@/lib/guides/roles";

import styles from "./how-it-works.module.css";

export const metadata: Metadata = {
  title: "How the portal works",
  description: "What each role can do in the AIESEC in Lebanon member portal, with example screens and a PDF guide for each role.",
};

const SIDES = [
  { side: "MC", title: "Member Committee" },
  { side: "LC", title: "Local committees" },
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <SiteHeader back />
      <main id="main">
        <section className={styles.hero}>
          <div className="wrap">
            <h1 className="t-title">How the portal works</h1>
            <p className="t-lead">Pick your role to see what you can do in the member portal, with example screens. Each guide is also a PDF to keep or share.</p>
          </div>
        </section>
        <div className={`wrap ${styles.sides}`}>
          {SIDES.map(({ side, title }) => (
            <section key={side} aria-labelledby={`side-${side}`}>
              <h2 id={`side-${side}`}>{title}</h2>
              <ul className={styles.roleGrid}>
                {GUIDE_ROLES.filter((r) => r.side === side).map((r) => (
                  <li key={r.slug} className={styles.roleCard}>
                    <h3>
                      <Link href={`/how-it-works/${r.slug}`}>{r.name}</Link>
                    </h3>
                    <p>{r.blurb}</p>
                    <a className={styles.pdf} href={`/guides/${r.slug}.pdf`} download aria-label={`${r.name} guide as a PDF`}>
                      PDF
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
