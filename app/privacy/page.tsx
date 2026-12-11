import type { Metadata } from "next";
import { connection } from "next/server";

import { CookieSettingsButton } from "@/components/CookieConsent";
import { SiteHeader } from "@/components/site/SiteHeader";
import { COOKIES } from "@/lib/cookie-policy";
import { getPublicContent } from "@/lib/data/content";
import { cn } from "@/lib/utils";

import styles from "./privacy.module.css";
import { Toc } from "./Toc";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "How AIESEC in Lebanon handles your details when you apply, and while you are a member.",
};

// From the AIESEC in Lebanon Privacy & Cookie Policy (M2), Sections 1-11 and Annex I. Change both together.
const LAST_UPDATED = "11 December 2026";

const SECTIONS = [
  { id: "who", label: "Who is responsible" },
  { id: "what", label: "What we collect" },
  { id: "who-sees", label: "Who sees it" },
  { id: "how-long", label: "How long we keep it" },
  { id: "cookies", label: "Cookies" },
  { id: "rights", label: "Your rights" },
  { id: "changes", label: "Changes" },
];

const BASES = [
  {
    title: "Your application",
    basis: "Steps before joining, Art. 6(1)(b)",
    text: "Full name, email, phone number and university, to process your application and contact you about it.",
  },
  {
    title: "Your date of birth",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "From your application or your EXPA profile, for member engagement activities, such as birthday wishes. You can object at any time.",
  },
  {
    title: "Keeping you for the next round",
    basis: "Your consent, Art. 6(1)(a)",
    text: "Only if you tick the box. You can withdraw it at any time by writing to us.",
  },
  {
    title: "Your membership",
    basis: "Your membership, Art. 6(1)(b)",
    text: "When you sign in with your AIESEC account, we receive your EXPA ID, name and positions (role, committee, function and dates) from EXPA, AIESEC's global system. We use them to let you in, show your role history and let your leaders support you. We also note when you last signed in.",
  },
  {
    title: "Your member details",
    basis: "Your membership, Art. 6(1)(b)",
    text: "Your phone number, personal email, university, field of study and graduation year, so your committee can reach and support you. We copy them from EXPA at each sign-in, except any you changed in the portal. Changes in the portal never go back to EXPA.",
  },
  {
    title: "Your emergency contact",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "Only if you add one: their name, how they relate to you and their phone number, so we can reach them if something happens to you at an AIESEC activity. Please tell them you shared their details.",
  },
  {
    title: "Your quote on the public site",
    basis: "Your consent, Art. 6(1)(a)",
    text: "Only with your written agreement: the quote, the name you choose to show, your role and committee. Withdraw it whenever you like and we take it down.",
  },
  {
    title: "Security",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "A record of sign-ins and administrative changes, with IDs rather than names. A keyed hash of your IP address, never the address itself, to limit repeated applications from one network. Our hosting provider also keeps technical logs (IP address, time, page, browser).",
  },
];

const WHO_SEES = [
  ["Your application", "The talent management team and the local committee (LC) you are assigned to."],
  [
    "Names, roles and teams",
    "Members: their own LC and the national board, this term. LC leaders: their LC, every term. National board members: every committee, every term.",
  ],
  [
    "Your full record, with your details",
    "Your LC president, the LC vice president for your function and the LC vice presidents for talent management and member experience. Nationally, the national president and the board members for talent management and member experience.",
  ],
  [
    "Your emergency contact and last sign-in",
    "Your LC president, the LC vice presidents for talent management and member experience, the national president and the board members for those functions.",
  ],
  ["Any of it, when needed", "The member who runs the portal, to keep it working and answer privacy requests."],
];

const KEPT = [
  ["Applications", "Until the end of the recruitment round, plus 3 months. Up to 12 months if you asked us to keep them."],
  ["Member records and details", "Deleted 24 months after your last position ends and your last visit to the portal."],
  ["Emergency contact", "Cleared within a day of your last position ending."],
  ["Role history", "Kept permanently: your name, EXPA ID, and the roles and terms you held, as part of AIESEC in Lebanon's history."],
  ["Quotes on the public site", "Until you withdraw your consent."],
  ["Sign-in records", "Sign-ins for 90 days, administrative changes for 24 months."],
  ["Application limits and hosting logs", "1 day for the hashed network address, at most 30 days for hosting logs."],
];

export default async function PrivacyPage() {
  await connection();
  const { text } = await getPublicContent();
  const email = text["site.contactEmail"];
  const mail = <a href={`mailto:${email}`}>{email}</a>;

  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className={styles.hero}>
          <div className="wrap">
            <h1 className="t-title">Privacy notice</h1>
            <p className="t-lead">How AIESEC in Lebanon handles your details when you apply, and while you are a member.</p>
            <div className={styles.meta}>
              <span className="tag tag-neutral">Updated {LAST_UPDATED}</span>
            </div>
          </div>
        </section>
        <div className={cn("wrap", styles.doc)}>
          <Toc items={SECTIONS} />
          <article className={styles.prose}>
            <h2 id="who">Who is responsible</h2>
            <p>
              <strong>AIESEC in Lebanon</strong> runs this membership portal and is the controller of your data. It is a non-profit
              association registered under the Lebanese Law of Associations of 3 August 1909 (Notification No. 1973 of the Ministry of
              Interior and Municipalities, 5 December 2011), with its registered office at Souhmarani Building, First Floor, Michel Sheha
              Street, Al Qantari, Beirut, Lebanon. Questions or requests: write to {mail}, for the attention of our Data Protection Officer.
            </p>

            <h2 id="what">What we collect, and why</h2>
            <div className={styles.basis}>
              {BASES.map((b) => (
                <article key={b.title}>
                  <h3>{b.title}</h3>
                  <span className="tag tag-neutral">Basis: {b.basis}</span>
                  <p>{b.text}</p>
                </article>
              ))}
            </div>
            <p>No analytics and no advertising. We do not sell your data.</p>

            <h2 id="who-sees">Who sees it, and where</h2>
            <p>You always see everything we hold about you. Others see only what their role needs:</p>
            <table className={cn("data-table", styles.table)}>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Who sees it</th>
                </tr>
              </thead>
              <tbody>
                {WHO_SEES.map(([what, who]) => (
                  <tr key={what}>
                    <td>{what}</td>
                    <td>{who}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Our processors are <strong>Google</strong> (Apps Script and Google Sheets, where applications are stored, in Google&apos;s
              data centres), <strong>Supabase, Inc.</strong> (the portal&apos;s database) and <strong>Vercel Inc.</strong> (hosting, in the
              United States). Where a country has no adequacy decision from the European Commission, transfers rely on the EU Standard
              Contractual Clauses in our providers&apos; data processing agreements. You can ask us for a copy.
            </p>

            <h2 id="how-long">How long we keep it</h2>
            <table className={cn("data-table", styles.table)}>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Kept for</th>
                </tr>
              </thead>
              <tbody>
                {KEPT.map(([what, how]) => (
                  <tr key={what}>
                    <td>{what}</td>
                    <td>{how}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              The role history is kept so that future boards know who held which role. It is our legitimate interest in keeping the
              organisation&apos;s history (Art. 6(1)(f)). You can object by writing to us.
            </p>

            <h2 id="cookies">Cookies</h2>
            <p>
              We use only strictly necessary cookies. No analytics or marketing cookies. You can change your choice at any time with{" "}
              <CookieSettingsButton className={styles.inlineButton} />.
            </p>
            <table className={cn("data-table", styles.table)}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Lifetime</th>
                </tr>
              </thead>
              <tbody>
                {COOKIES.map((c) => (
                  <tr key={c.name}>
                    <td className={styles.code}>{c.name}</td>
                    <td>{c.purpose}</td>
                    <td>{c.lifetime}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2 id="rights">Your rights</h2>
            <ul>
              <li>
                Ask for access to your data and a copy, correction, erasure or restriction, object to its use, and withdraw consent at any
                time.
              </li>
              <li>Members can download their data and ask for its deletion themselves, from Your data in the portal.</li>
              <li>For anything else, write to {mail}. We may first ask you to confirm who you are.</li>
              <li>
                We answer within one month. For complex requests this can extend by two months, and we tell you so within the first month.
              </li>
              <li>
                You can complain to the supervisory authority where you live or work. In the EU this can also be the Dutch Autoriteit
                Persoonsgegevens, through our EU representative; in the UK, the Information Commissioner&apos;s Office.
              </li>
            </ul>
            <p>
              Under Article 27 GDPR, our representative in the EU is <strong>Stichting AIESEC International</strong> (The Netherlands), and
              in the UK <strong>A.I.E.S.E.C. (U.K.) Limited</strong>.
            </p>

            <h2 id="changes">Changes</h2>
            <p>
              We review this notice at least once a year and whenever the portal changes what it collects. The date at the top shows the
              latest change.
            </p>
          </article>
        </div>
      </main>
    </>
  );
}
