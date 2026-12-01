import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CookieSettingsButton } from "@/components/CookieConsent";
import { COOKIES, PRIVACY_CONTACT_EMAIL } from "@/lib/cookie-policy";

export const metadata = {
  title: "Privacy Notice | AIESEC Lebanon",
  description: "How AIESEC in Lebanon handles the details you give when you apply to become a member.",
};

// From the AIESEC in Lebanon Privacy & Cookie Policy (M2), Sections 1-11 and Annex I. Change both together.
const LAST_UPDATED = "1 December 2026";

const H2 = "mt-10 text-2xl font-bold text-text";
const P = "mt-3 leading-relaxed text-slate-600";
const LIST = "mt-3 list-disc space-y-2 pl-6 leading-relaxed text-slate-600";
const EMAIL = (
  <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="font-semibold text-primary underline">
    {PRIVACY_CONTACT_EMAIL}
  </a>
);

export default function PrivacyPage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-32">
        <h1 className="text-4xl font-bold md:text-5xl">Privacy Notice</h1>
        <p className={P}>
          How AIESEC in Lebanon handles the details you give when you apply to become a member. Last updated{" "}
          {LAST_UPDATED}.
        </p>

        <h2 className={H2}>Who is responsible</h2>
        <p className={P}>
          <strong>AIESEC in Lebanon</strong> runs this membership portal and is the controller of your data. It is a
          non-profit association registered under the Lebanese Law of Associations of 3 August 1909 (Notification
          No. 1973 of the Ministry of Interior and Municipalities, 5 December 2011), with its registered office at
          Souhmarani Building, First Floor, Michel Sheha Street, Al Qantari, Beirut, Lebanon. Questions or requests:
          write to {EMAIL}, for the attention of our Data Protection Officer.
        </p>

        <h2 className={H2}>What we collect, and why</h2>
        <ul className={LIST}>
          <li>
            <strong>Your application</strong>: full name, email, phone number and university. We use them to process
            your application and contact you about it. These are steps you ask for before joining as a volunteer
            (Art. 6(1)(b) GDPR).
          </li>
          <li>
            <strong>Your date of birth</strong>, used for member engagement activities. This is our legitimate
            interest in engaging our members (Art. 6(1)(f)).
          </li>
          <li>
            <strong>Keeping you for the next recruitment round</strong>, only if you tick the box: your consent (Art.
            6(1)(a)). You can withdraw it at any time by writing to us.
          </li>
          <li>
            <strong>Security</strong>: your IP address is held in server memory for up to 10 minutes to limit repeated
            submissions from one network. It is not stored with your application. Our hosting provider also keeps
            technical logs (IP address, time, page, browser). This is our legitimate interest in keeping the portal
            secure (Art. 6(1)(f)).
          </li>
        </ul>
        <p className={P}>No account, no analytics and no advertising. We do not sell your data.</p>

        <h2 className={H2}>Who receives it, and where</h2>
        <ul className={LIST}>
          <li>The AIESEC in Lebanon Talent Management team and the local committee (LC) you are assigned to.</li>
          <li>
            Our processors: <strong>Google</strong> (Apps Script and Google Sheets, where applications are stored, in
            Google&apos;s data centres) and <strong>Vercel Inc.</strong> (hosting, in the United States).
          </li>
        </ul>
        <p className={P}>
          Where a country has no adequacy decision from the European Commission, transfers rely on the EU Standard
          Contractual Clauses in our providers&apos; data processing agreements. You can ask us for a copy.
        </p>

        <h2 className={H2}>How long we keep it</h2>
        <ul className={LIST}>
          <li>Applications: until the end of the recruitment round, plus 3 months.</li>
          <li>If you asked us to keep your details for the next round: up to 12 months.</li>
          <li>Hosting logs: at most 30 days.</li>
        </ul>

        <h2 id="cookies" className={H2}>
          Cookies
        </h2>
        <p className={P}>
          We use only one strictly necessary cookie, set when you answer the cookie banner. No analytics or marketing
          cookies. You can change your choice at any time with the{" "}
          <CookieSettingsButton className="font-semibold text-primary underline cursor-pointer" /> link at the bottom
          of the page.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Purpose</th>
                <th className="py-2 pr-4">Lifetime</th>
                <th className="py-2">Category</th>
              </tr>
            </thead>
            <tbody className="text-slate-600">
              {COOKIES.map((c) => (
                <tr key={c.name} className="border-b border-slate-100">
                  <td className="py-2 pr-4 font-mono">{c.name}</td>
                  <td className="py-2 pr-4">{c.purpose}</td>
                  <td className="py-2 pr-4">{c.lifetime}</td>
                  <td className="py-2">{c.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className={H2}>Your rights</h2>
        <p className={P}>
          You can ask for access to your data and a copy of it, correction, erasure, restriction, or object to its
          use, and withdraw consent at any time. Write to {EMAIL}. We answer within one month (extendable by two
          months for complex requests, in which case we tell you within the first month) and may first ask you to
          confirm who you are. You can also complain to the supervisory authority where you live or work. In the EU
          this can also be the Dutch Autoriteit Persoonsgegevens, through our EU representative; in the UK, the
          Information Commissioner&apos;s Office.
        </p>
        <p className={P}>
          Under Article 27 GDPR, our representative in the EU is <strong>Stichting AIESEC International</strong> (The
          Netherlands), and in the UK <strong>A.I.E.S.E.C. (U.K.) Limited</strong>.
        </p>

        <h2 className={H2}>Changes</h2>
        <p className={P}>
          We review this notice at least once a year and whenever the portal changes what it collects. The date at
          the top shows the latest change.
        </p>
      </main>
      <Footer />
    </>
  );
}
