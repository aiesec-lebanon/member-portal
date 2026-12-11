import { ArrowLeft } from "lucide-react";

import { Brand } from "@/components/ui/Brand";
import { ButtonLink } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

import styles from "./site.module.css";

type Props = { sections?: { href: string; label: string }[]; signIn?: boolean; back?: boolean };

export function SiteHeader({ sections = [], signIn = false, back = false }: Props) {
  return (
    <header className={styles.head}>
      <div className={`wrap ${styles.headRow}`}>
        <Brand />
        {sections.length > 0 && (
          <nav className={styles.sections} aria-label="Sections">
            {sections.map((s) => (
              <a key={s.href} href={s.href}>
                {s.label}
              </a>
            ))}
          </nav>
        )}
        <div className={styles.end}>
          <ThemeToggle />
          {signIn && (
            <ButtonLink href="/signin" variant="ghost" size="sm" className={styles.signIn}>
              Member sign in
            </ButtonLink>
          )}
          {back ? (
            <ButtonLink href="/" variant="ghost" size="sm" aria-label="Back to home">
              <ArrowLeft className="ic" aria-hidden />
              <span className={styles.hideSm}>Back to home</span>
            </ButtonLink>
          ) : (
            <ButtonLink href="/apply" size="sm">
              Apply now
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}
