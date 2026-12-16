import Image from "next/image";

import type { LetterSnapshot } from "@/lib/data/letters";
import { showCode } from "@/lib/engagement/letters";
import { PARTS } from "@/lib/events/defaults";
import { dayMonthUtc, dayRange, shortDate } from "@/lib/format";

import s from "../engagement.module.css";

const when = (iso: string | null) => (iso ? `${dayMonthUtc(new Date(iso))} ${iso.slice(0, 4)}` : "Now");

export function Letter({ snapshot: l, code, issuedAt, verifyAt }: { snapshot: LetterSnapshot; code: string | null; issuedAt: Date; verifyAt: string }) {
  const current = l.roles.some((r) => r.to === null);
  return (
    <article className={`card ${s.letter}`} aria-label="Membership letter">
      <header>
        <Image src="/brand/aiesec-logo-blue.svg" alt="AIESEC" width={168} height={24} unoptimized />
        <p>
          AIESEC in Lebanon
          <br />
          {shortDate(issuedAt)}
          {code && (
            <>
              <br />
              Reference <code>{showCode(code)}</code>
            </>
          )}
        </p>
      </header>
      <h2>Membership letter</h2>
      <p>To whom it may concern,</p>
      <p>
        This letter confirms that <strong>{l.fullName}</strong> {current ? "is" : "was"} a member of AIESEC in Lebanon, part of AIESEC, the global
        youth-run organisation, and held the roles below.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Committee</th>
            <th scope="col">From</th>
            <th scope="col">To</th>
          </tr>
        </thead>
        <tbody>
          {l.roles.map((r, i) => (
            <tr key={i}>
              <td>{r.title}</td>
              <td>{r.committee}</td>
              <td>{when(r.from)}</td>
              <td>{when(r.to)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {l.hours > 0 && (
        <p>
          Volunteer hours recorded in our member portal, meetings included: <strong>{l.hours.toLocaleString("en-GB")}</strong>.
        </p>
      )}
      {Boolean(l.events) && (
        <p>
          Events taken part in, recorded in our member portal: <strong>{l.events}</strong>.
        </p>
      )}
      {l.led && l.led.length > 0 && (
        <table>
          <caption>Events organised or facilitated</caption>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Committee</th>
              <th scope="col">Role</th>
              <th scope="col">Dates</th>
            </tr>
          </thead>
          <tbody>
            {l.led.map((e, i) => (
              <tr key={i}>
                <td>{e.title}</td>
                <td>{e.committee}</td>
                <td>{PARTS[e.part]}</td>
                <td>{dayRange(new Date(e.from), new Date(e.to))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <footer>
        {code
          ? `To check this letter, go to ${verifyAt} and enter the reference ${showCode(code)}. It shows the name, roles and date of issue.`
          : "A preview. Printing it adds a reference anyone can check."}
      </footer>
    </article>
  );
}
