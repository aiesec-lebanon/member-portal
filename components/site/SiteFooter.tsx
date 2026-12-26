import Link from "next/link";

import { CookieSettingsButton } from "@/components/CookieConsent";
import { Brand } from "@/components/ui/Brand";

import styles from "./site.module.css";

export function SiteFooter({ tagline, contactEmail }: { tagline: string; contactEmail: string }) {
  return (
    <footer className={styles.foot}>
      <div className={`wrap ${styles.footGrid}`}>
        <div>
          <Brand />
          <p className={`t-sm t-muted ${styles.tagline}`}>{tagline}</p>
        </div>
        <div>
          <h2>AIESEC in Lebanon</h2>
          <ul>
            <li>
              <Link href="/apply">Apply</Link>
            </li>
            <li>
              <Link href="/signin">Member sign in</Link>
            </li>
            <li>
              <Link href="/how-it-works">How the portal works</Link>
            </li>
            <li>
              <Link href="/status">Platform status</Link>
            </li>
            <li>
              <a href="https://aieseclb.org">aieseclb.org</a>
            </li>
          </ul>
        </div>
        <div>
          <h2>Your data</h2>
          <ul>
            <li>
              <Link href="/privacy">Privacy notice</Link>
            </li>
            <li>
              <CookieSettingsButton className={styles.linkButton} />
            </li>
            <li>
              <a href={`mailto:${contactEmail}`}>Contact us</a>
            </li>
          </ul>
        </div>
      </div>
      <div className={styles.legal}>
        <div className={`wrap ${styles.legalRow}`}>
          <span>© {new Date().getFullYear()} AIESEC in Lebanon</span>
        </div>
      </div>
    </footer>
  );
}
