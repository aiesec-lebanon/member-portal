import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";

import s from "../../compliance.module.css";
import { PolicyForm } from "../PolicyForm";

export const metadata: Metadata = { title: "Add a policy" };

export default async function NewPolicyPage() {
  const actor = await requireActor();
  if (!can(actor, { action: "policy.manage" })) notFound();
  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/policies">Policies</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">Add a policy</span>
          </nav>
          <h1 className="t-title">Add a policy</h1>
          <p className="t-muted">Everyone it&apos;s for sees it on Home until they accept it.</p>
        </div>
      </div>
      <div className={s.narrow}>
        <section className="card">
          <PolicyForm policy={null} />
        </section>
      </div>
    </>
  );
}
