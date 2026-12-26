import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { getPolicy } from "@/lib/data/policies";

import s from "../../compliance.module.css";
import { retirePolicyAction } from "../actions";
import { PolicyForm } from "../PolicyForm";

export const metadata: Metadata = { title: "Edit policy" };

export default async function EditPolicyPage(props: PageProps<"/app/policies/[id]">) {
  const actor = await requireActor();
  const { id } = await props.params;
  if (!can(actor, { action: "policy.manage" }) || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const policy = await getPolicy(actor, id);
  if (!policy) notFound();
  return (
    <>
      <div className="page-head">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/app/policies">Policies</Link>
            <ChevronRight className="ic" aria-hidden />
            <span aria-current="page">{policy.title}</span>
          </nav>
          <h1 className="t-title">Edit policy</h1>
          <p className="t-muted">Version {policy.version}.</p>
        </div>
      </div>
      <div className={s.narrow}>
        <section className="card">
          <PolicyForm policy={policy} />
        </section>
        {!policy.retiredAt && (
          <section className="card" aria-labelledby="retire">
            <div className="card-head">
              <h2 id="retire">Retire it</h2>
            </div>
            <form action={retirePolicyAction.bind(null, policy.id, true)} className={s.body}>
              <p className="t-muted">Nobody is asked to accept it any more. Past acceptances are kept, and you can bring it back.</p>
              <div>
                <button type="submit" className={buttonClass({ variant: "secondary" })}>
                  Retire policy
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
