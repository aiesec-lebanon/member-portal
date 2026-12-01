"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { CONSENT_COOKIE, CONSENT_MAX_AGE_SECONDS, COOKIE_POLICY_VERSION } from "@/lib/cookie-policy";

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

const BUTTON =
  "h-11 rounded-xl border-2 border-primary bg-white px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-white cursor-pointer";

const CATEGORIES = [
  ["Strictly necessary", "Needed for the site to work. Here, only remembering your cookie choice.", "Always on"],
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
    <section aria-labelledby="cookie-title" className="fixed inset-x-0 bottom-0 z-[100] p-3 md:p-6">
      <div className="mx-auto max-h-[85vh] max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-700 shadow-premium">
        <h2 id="cookie-title" className="text-lg font-bold text-text">
          {panel ? "Cookie preferences" : "Cookies"}
        </h2>
        {panel ? (
          <>
            <p className="mt-2 text-sm">
              Some cookies are needed to make the site work and cannot be turned off. For anything else we
              would need your consent. You can change your choice at any time with the <strong>Cookies</strong> link
              at the bottom of the page.
            </p>
            <table className="mt-3 w-full text-left text-sm">
              <tbody>
                {CATEGORIES.map(([name, what, status]) => (
                  <tr key={name} className="border-b border-slate-100 align-top">
                    <th scope="row" className="py-2 pr-3 font-semibold text-text">{name}</th>
                    <td className="py-2 pr-3">{what}</td>
                    <td className="py-2">{status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="mt-2 text-sm">
            AIESEC in Lebanon uses only one <strong>strictly necessary</strong> cookie on the membership portal,
            to remember your cookie choice. We do not use analytics or marketing cookies here. You can change
            your mind at any time with the <strong>Cookies</strong> link at the bottom of the page.{" "}
            <Link href="/privacy" className="font-semibold text-primary underline">
              Privacy Notice
            </Link>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={BUTTON} onClick={() => choose(true)}>Allow all</button>
          <button type="button" className={BUTTON} onClick={() => choose(false)}>Reject all</button>
          {!panel && (
            <button type="button" className={BUTTON} onClick={() => setPanel(true)}>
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
      Cookies
    </button>
  );
}
