"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { buttonClass } from "@/components/ui/Button";
import { CONSENT_COOKIE, CONSENT_MAX_AGE_SECONDS, COOKIE_POLICY_VERSION } from "@/lib/cookie-policy";

import styles from "./cookie-consent.module.css";

const OPEN_EVENT = "ail:open-cookie-panel";
const CHANGE_EVENT = "ail:cookie-consent-change";
let decidedInMemory = false; // if cookies are blocked, the banner still goes away once answered

function hasDecided() {
  if (decidedInMemory) return true;
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1);
  try {
    return !!raw && JSON.parse(decodeURIComponent(raw)).v === COOKIE_POLICY_VERSION;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function save(allow: boolean) {
  const value = { v: COOKIE_POLICY_VERSION, necessary: true, performance: allow, marketing: allow, ts: new Date().toISOString() };
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
  decidedInMemory = true;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const CATEGORIES = [
  ["Strictly necessary", "Needed for the site to work: remembering your cookie choice, and keeping members signed in.", "Always on"],
  ["Performance", "Tell us how visitors use a site, so we can improve it.", "Not used on this site"],
  ["Marketing", "Help decide which offers may be relevant to you and tailor ads on other sites.", "Not used on this site"],
];

/** AIESEC in Lebanon cookie banner and panel (M2 Annex L). Stays until the visitor answers. */
export default function CookieConsent() {
  // On the server the banner is treated as answered, so returning visitors never see a flash
  const decided = useSyncExternalStore(subscribe, hasDecided, () => true);
  const [panel, setPanel] = useState(false);

  useEffect(() => {
    const open = () => setPanel(true);
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  if (decided && !panel) return null;

  const choose = (allow: boolean) => {
    save(allow);
    setPanel(false);
  };

  return (
    <section aria-labelledby="cookie-title" className={styles.banner}>
      <div className={`card ${styles.box}`}>
        <h2 id="cookie-title">{panel ? "Cookie preferences" : "Cookies"}</h2>
        {panel ? (
          <>
            <p>
              Some cookies are needed to make the site work and cannot be turned off. For anything else we would need
              your consent. You can change your choice at any time with Cookie settings, at the foot of the home page or
              in the privacy notice.
            </p>
            <table className={styles.table}>
              <tbody>
                {CATEGORIES.map(([name, what, status]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{what}</td>
                    <td>{status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p>
            AIESEC in Lebanon uses only <strong>strictly necessary</strong> cookies on the membership portal: one
            remembers your cookie choice, and members who sign in get two more that keep the sign-in safe and keep them
            signed in. We do not use analytics or marketing cookies. You can change your mind at any time with Cookie
            settings, at the foot of the home page or in the privacy notice. <Link href="/privacy">Privacy notice</Link>
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={buttonClass({ variant: "secondary" })} onClick={() => choose(true)}>
            Allow all
          </button>
          <button type="button" className={buttonClass({ variant: "secondary" })} onClick={() => choose(false)}>
            Reject all
          </button>
          {!panel && (
            <button type="button" className={buttonClass({ variant: "ghost" })} onClick={() => setPanel(true)}>
              Learn more / choose preferences
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      Cookie settings
    </button>
  );
}
