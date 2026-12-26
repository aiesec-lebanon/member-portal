import { CalendarCheck, MessagesSquare, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";

import { SiteHeader } from "@/components/site/SiteHeader";
import { getPublicContent } from "@/lib/data/content";
import { formSlug } from "@/lib/site";
import { cn } from "@/lib/utils";

import styles from "./apply.module.css";
import { ApplyForm } from "./ApplyForm";
import { FormEmbed } from "./FormEmbed";

export const metadata: Metadata = {
  title: "Apply to join",
  description: "Apply to join AIESEC in Lebanon. It takes about five minutes.",
};

const ICONS = [CalendarCheck, MessagesSquare, Users];

export default async function ApplyPage() {
  await connection();
  const { sections, text } = await getPublicContent();
  const steps = ([1, 2, 3] as const).map((n) => ({ title: text[`apply.step${n}Title`], text: text[`apply.step${n}Text`] }));
  const slug = formSlug(text["apply.formLink"]);

  return (
    <>
      <SiteHeader back />
      <main id="main" className={cn("wrap", styles.layout)}>
        {slug ? (
          <section className={cn("card", styles.formCard)} aria-labelledby="apply-title">
            <h1 id="apply-title" className="t-title">
              Apply to join
            </h1>
            {text["apply.round"] && <p className={styles.round}>{text["apply.round"]}</p>}
            <FormEmbed slug={slug} />
          </section>
        ) : (
          <ApplyForm
            universities={sections.UNIVERSITY.map((u) => ({ value: u.title, label: u.note ? `${u.title} (${u.note})` : u.title }))}
            round={text["apply.round"]}
            steps={steps}
            contactEmail={text["site.contactEmail"]}
          />
        )}
        <aside className={styles.side} aria-labelledby="next-title">
          <div className="photo">
            <Image src="/images/site/community.webp" alt="Members with children during a community project" width={1280} height={720} sizes="(max-width: 900px) 1px, 760px" />
          </div>
          <h2 id="next-title" className="t-h3">
            {text["apply.nextTitle"]}
          </h2>
          <ol className={styles.next}>
            {steps.map((step, i) => {
              const Icon = ICONS[i];
              return (
                <li key={step.title}>
                  <span className={styles.icon}>
                    <Icon className="ic" aria-hidden />
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </aside>
      </main>
    </>
  );
}
