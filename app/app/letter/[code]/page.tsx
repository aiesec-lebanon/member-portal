import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireActor } from "@/lib/auth/server";
import { myLetter } from "@/lib/data/letters";
import { readCode } from "@/lib/engagement/letters";

import { Letter } from "../Letter";
import { PrintButton } from "../PrintButton";

export const metadata: Metadata = { title: "Membership letter" };

export default async function PrintLetterPage(props: PageProps<"/app/letter/[code]">) {
  const actor = await requireActor();
  const code = readCode((await props.params).code);
  const letter = code ? await myLetter(actor, code) : null;
  if (!letter) notFound();
  const h = await headers();

  return (
    <>
      <div className="page-head no-print">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/letter">Membership letter</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">To print</span>
          </nav>
          <h1 className="t-title">Your letter</h1>
          <p className="t-muted">Anyone with the reference can check it. The details are as they were on the day you got it.</p>
        </div>
        <PrintButton />
      </div>
      <Letter snapshot={letter.snapshot} code={letter.code} issuedAt={letter.issuedAt} verifyAt={`${h.get("host")}/verify`} />
    </>
  );
}
