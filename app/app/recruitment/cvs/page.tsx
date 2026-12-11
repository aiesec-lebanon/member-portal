import { ChevronRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { cvsToDelete } from "@/lib/data/recruitment/rounds";
import { shortDate } from "@/lib/format";

import { clearCvsAction } from "../actions";
import s from "../recruitment.module.css";

export const metadata: Metadata = { title: "CVs to delete" };

// The applications are gone; these files are still in the form owner's Drive.
export default async function CvsPage() {
  const actor = await requireActor();
  if (!can(actor, { action: "recruit.rounds" })) notFound();
  const cvs = await cvsToDelete(actor);

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/app/recruitment">Recruitment</Link>
        <ChevronRight className="ic" aria-hidden />
        <span>CVs to delete</span>
      </nav>
      <div className="page-head">
        <h1 className="t-title">CVs to delete in Drive</h1>
      </div>
      {cvs.length === 0 ? (
        <p className={s.empty}>Nothing to delete.</p>
      ) : (
        <section className="card card-pad">
          <p className="t-muted">Open each one and delete it in Drive, then empty Drive&apos;s bin.</p>
          <ul className={s.cvList}>
            {cvs.map((c) => (
              <li key={c.id}>
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="ic" aria-hidden /> {c.roundName}, deleted {shortDate(c.deletedAt)}
                </a>
              </li>
            ))}
          </ul>
          <form action={clearCvsAction.bind(null, cvs.map((c) => c.id))}>
            <button type="submit" className={buttonClass({})}>
              I deleted them all
            </button>
          </form>
        </section>
      )}
    </>
  );
}
