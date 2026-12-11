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
  ["Performance", "Tell us how visitors use a site, so we can improve it.", "Not used"],
  ["Marketing", "Help decide which offers may be relevant to you and tailor ads on other sites.", "Not used"],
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
            <p>Cookies the site needs can&apos;t be turned off. We would ask before using any other kind.</p>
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
            We use only the cookies the site needs: one remembers this choice, and two keep members signed in. No
            analytics or marketing. Change it any time in Cookie settings. <Link href="/privacy">Privacy notice</Link>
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
              Preferences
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
