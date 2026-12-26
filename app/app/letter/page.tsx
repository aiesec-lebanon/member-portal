import { ChevronRight, Printer } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { buttonClass } from "@/components/ui/Button";
import { requireActor } from "@/lib/auth/server";
import { letterPreview, myLetters } from "@/lib/data/letters";
import { showCode } from "@/lib/engagement/letters";
import { shortDate } from "@/lib/format";

import s from "../engagement.module.css";
import { issueLetterAction } from "./actions";
import { Letter } from "./Letter";

export const metadata: Metadata = { title: "Membership letter" };

export default async function LetterPage() {
  const actor = await requireActor();
  const [preview, letters, h] = await Promise.all([letterPreview(actor), myLetters(actor), headers()]);

  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/profile">Your profile</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Membership letter</span>
          </nav>
          <h1 className="t-title">Membership letter</h1>
          <p className="t-muted">For a job, a visa or a scholarship. It lists your roles from EXPA, and the hours and events recorded here.</p>
        </div>
        <form action={issueLetterAction}>
          <button type="submit" className={buttonClass({})}>
            <Printer className="ic" aria-hidden />
            Get a letter to print
          </button>
        </form>
      </div>

      <div className="split">
        <Letter snapshot={preview} code={null} issuedAt={new Date()} verifyAt={`${h.get("host")}/verify`} />
        <section className="card" aria-labelledby="issued">
          <div className="card-head">
            <h2 id="issued">Letters you printed</h2>
          </div>
          {letters.length === 0 ? (
            <p className={s.empty}>None yet.</p>
          ) : (
            <ul className={s.notes}>
              {letters.map((l) => (
                <li key={l.code}>
                  <Link href={`/app/letter/${l.code}`}>{showCode(l.code)}</Link>
                  <span>{shortDate(l.issuedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
