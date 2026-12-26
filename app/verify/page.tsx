import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";

import { Brand } from "@/components/ui/Brand";
import { buttonClass } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { allowVerify, verifyLetter } from "@/lib/data/letters";
import { readCode } from "@/lib/engagement/letters";
import { dayMonthUtc, shortDate } from "@/lib/format";
import { clientIp } from "@/lib/security/client-ip";

import styles from "./verify.module.css";

export const metadata: Metadata = {
  title: "Check a membership letter",
  description: "Check a membership letter from AIESEC in Lebanon with its reference.",
  robots: { index: false, follow: false },
};

const when = (iso: string | null) => (iso ? `${dayMonthUtc(new Date(iso))} ${iso.slice(0, 4)}` : "Now");

type Result = { error: string; letter?: never } | { letter: NonNullable<Awaited<ReturnType<typeof verifyLetter>>>; error?: never };

async function check(input: string | undefined): Promise<Result | null> {
  if (!input) return null;
  const code = readCode(input);
  if (!code) return { error: "A reference has 12 letters and numbers, like ABCD-EFGH-JKLM." };
  if (!(await allowVerify(clientIp(await headers())))) return { error: "Too many checks from your network. Try again in ten minutes." };
  const letter = await verifyLetter(code);
  return letter ? { letter } : { error: "No letter has this reference. Check it against the printed letter." };
}

export default async function VerifyPage(props: PageProps<"/verify">) {
  const raw = (await props.searchParams).code;
  const input = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 40) || undefined;
  const result = await check(input);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <Brand />
        <ThemeToggle />
      </header>
      <main className={styles.box}>
        <div>
          <h1 className="t-title">Check a membership letter</h1>
          <p className={styles.intro}>Enter the reference printed at the bottom of the letter.</p>
        </div>
        <form method="get" className={styles.form}>
          <div className={`field ${result?.error ? "is-error" : ""}`}>
            <label htmlFor="code">Reference</label>
            <input
              id="code"
              name="code"
              className="input"
              defaultValue={input}
              required
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={result?.error ? true : undefined}
              aria-describedby={result?.error ? "code-error" : undefined}
            />
          </div>
          <button type="submit" className={buttonClass({})}>
            Check
          </button>
        </form>
        {result?.error && (
          <p id="code-error" className="alert alert-danger" role="alert">
            <CircleAlert className="ic" aria-hidden />
            {result.error}
          </p>
        )}
        {result?.letter && (
          <section className={`card ${styles.result}`} aria-labelledby="found">
            <h2 id="found">
              <CircleCheck className="ic" aria-hidden />
              Issued to {result.letter.fullName} on {shortDate(result.letter.issuedAt)}
            </h2>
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
                {result.letter.roles.map((r, i) => (
                  <tr key={i}>
                    <td>{r.title}</td>
                    <td>{r.committee}</td>
                    <td>{when(r.from)}</td>
                    <td>{when(r.to)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>As the roles stood on that day.</p>
          </section>
        )}
      </main>
    </div>
  );
}
