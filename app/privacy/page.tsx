import type { Metadata } from "next";
import { connection } from "next/server";
import { Fragment } from "react";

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
const LAST_UPDATED = "17 December 2026";

const SECTIONS = [
  { id: "who", label: "Who is responsible" },
  { id: "what", label: "What we collect" },
  { id: "who-sees", label: "Who sees it" },
  { id: "cookies", label: "Cookies" },
  { id: "rights", label: "Your rights" },
  { id: "changes", label: "Changes" },
];

const BASES = [
  {
    title: "Your application",
    basis: "Steps before joining, Art. 6(1)(b)",
    text: "Your name, email, phone number, university and field of study, the area you'd like to join, your answers and your CV, to process your application and contact you about it. The members who interview you add notes and scores.",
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
    text: "When you sign in with your AIESEC account, we receive your EXPA ID, name and positions (role, committee, function and dates) from EXPA, AIESEC's global system. We use them to let you in, show your role history and let your leaders support you. We also note when you last signed in. Your name and the roles you held stay part of AIESEC in Lebanon's history, so future boards know who held which role; you can object by writing to us.",
  },
  {
    title: "Your member details",
    basis: "Your membership, Art. 6(1)(b)",
    text: "Your phone number, personal email, university, field of study and graduation year, so your committee can reach and support you. We copy them from EXPA at each sign-in, except any you changed in the portal. Changes in the portal never go back to EXPA.",
  },
  {
    title: "Joining and leaving",
    basis: "Your membership, Art. 6(1)(b)",
    text: "When your first role starts, or your last one ends, we open a checklist of tasks for you and your committee's member experience team, who may also name a buddy for you. What you write in a handover is shown to the people who take the same role after you.",
  },
  {
    title: "Your exit survey",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "Only if you answer it: why you're leaving, whether you'd recommend AIESEC and anything else you add. Your committee's president and member experience team see your answers with your name, so they can improve the experience for others.",
  },
  {
    title: "Meetings and hours",
    basis: "Your membership, Art. 6(1)(b)",
    text: "Which committee meetings you were expected at and whether you came, the events you took part in and how, the hours from your ClickUp tasks and who set them, and the days you say you'll be away with the reason. Your leaders see them to plan meetings and recognise your work, and your events show on your profile. If you make a calendar link, the calendar app you add it to reads your meetings, events and away days from it.",
  },
  {
    title: "Recognition and check-ins",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "Recognition members give each other, with an AIESEC value and a message, shown to the committee of the person recognised. If you miss meetings or don't sign in for a while, your member experience team may check in with you and keep a short note.",
  },
  {
    title: "Goals, reviews and learning",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "Your goals for each term, the reviews you and your leader write at mid-term and at the end of the term, and conferences, courses and workshops you add. Reviews use words, not scores, and no decision about you is made automatically. You see everything your leader writes about you.",
  },
  {
    title: "Next-term plans",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "If you say what you'd like to do next term, the people who plan the next term see it with your role, terms served, hours and attendance.",
  },
  {
    title: "Reports about committees",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "Committee leaders and the national board see counts and shares for each committee and term, such as how many members joined, stayed or attended meetings. Reports show no names, averages of answers show only from 5 answers, and if you opted out of statistics in EXPA you aren't counted.",
  },
  {
    title: "Policies you accept",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "When you accept a policy such as the code of conduct, we keep which version you accepted and when. Your committee's people leads see whether you have.",
  },
  {
    title: "Concerns and cases",
    basis: "Legitimate interest, Art. 6(1)(f)",
    text: "If you raise a concern, or one involves you, only the people who handle cases for that committee read it, and each time someone opens it is logged. Anyone linked to a case can't open it. If you send a concern anonymously, we keep nothing that links it to you. To see what a case says about you, write to the data protection officer.",
  },
  {
    title: "Membership letters",
    basis: "Your request, Art. 6(1)(b)",
    text: "When you get a membership letter to print, we keep what it said and its reference. Anyone who enters the reference sees your name, your roles and the date it was issued.",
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
  ["Your application", "The member experience team of the local committee (LC) you are assigned to, and of the national board, and the members who interview you."],
  [
    "Names, roles and teams",
    "Members: their own LC and the national board, this term. LC leaders: their LC, every term. National board members: every committee, every term.",
  ],
  [
    "Your full record, with your details and when you last signed in",
    "Your LC president, the LC vice president for your function and the LC vice president for member experience. Nationally, the national president and the board member for member experience. On the national board, also the board member for your function.",
  ],
  [
    "Your emergency contact",
    "Your LC president, the LC vice president for member experience, the national president and the board member for member experience.",
  ],
  ["Check-in notes about you", "The people who check in with your committee's members: your LC president, the LC vice president for member experience and member experience team leaders, and nationally the president and the board member for member experience."],
  [
    "Your goals and reviews",
    "You, and the leaders who review you: your team leader, the LC vice president for your function, your LC president and the LC vice president for member experience. Nationally, the president and the board member for member experience.",
  ],
  ["Your next-term plan", "Your LC president and the LC vice president for member experience. Nationally, the president and the board member for member experience."],
  [
    "Your attendance, hours and away days",
    "Leaders who plan your meetings see when you're away. Your team leader, the LC vice president for your function and your LC president confirm your hours. Your LC president, the LC vice president for member experience and member experience team leaders see everyone's; nationally, the president and the board member for member experience.",
  ],
  [
    "Concerns and cases",
    "The people who handle cases for the committee it went to: by default the LC president and the LC vice president for member experience, or nationally the president and the board member for member experience. Concerns about personal data also reach the data protection officer. Never anyone linked to the case.",
  ],
  ["Any of it, when needed", "The member who runs the portal, to keep it working and answer privacy requests."],
];

// Cookie names may wrap after _ or -, so the table fits a phone.
function wrappable(name: string) {
  return name.split(/(?<=[_-])/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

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
            <p>
              Your data in the portal shows what we hold about you, and you can download it. For anything it doesn&apos;t show, such as a case,
              ask the data protection officer. Others see only what their role needs:
            </p>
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
              Our processors are <strong>Google</strong> (Google Drive, where the CV you upload with an application is kept, and Google Sheets
              while the older application form is in use, in Google&apos;s data centres), <strong>Supabase, Inc.</strong> (the portal&apos;s
              database, where applications and member records are kept) and <strong>Vercel Inc.</strong> (hosting, in the
              United States). Where a country has no adequacy decision from the European Commission, transfers rely on the EU Standard
              Contractual Clauses in our providers&apos; data processing agreements. You can ask us for a copy.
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
                    <td className={styles.code}>{wrappable(c.name)}</td>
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
