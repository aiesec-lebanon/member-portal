import { CircleCheck, ExternalLink, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ButtonLink, buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { POLICY_AUDIENCES } from "@/lib/compliance/values";
import { myPolicies, policyOffices, retiredPolicies } from "@/lib/data/policies";
import { shortDate } from "@/lib/format";

import { first } from "../people/shared";
import s from "../compliance.module.css";
import { acceptPolicyAction, retirePolicyAction } from "./actions";
import { PolicyTabs } from "./Tabs";

export const metadata: Metadata = { title: "Policies" };

type Policy = Awaited<ReturnType<typeof myPolicies>>[number];

function Standing({ policy }: { policy: Policy }) {
  if (policy.acceptedAt)
    return (
      <span className={s.status}>
        <CircleCheck className="ic" aria-hidden />
        Accepted {shortDate(policy.acceptedAt)}
      </span>
    );
  if (!policy.required) return <span className="tag tag-neutral">Not asked of you</span>;
  return <span className="tag tag-warning">{policy.acceptedBefore ? "Changed since you accepted" : "To accept"}</span>;
}

export default async function PoliciesPage(props: PageProps<"/app/policies">) {
  const actor = await requireActor();
  const manage = can(actor, { action: "policy.manage" });
  const [policies, offices, retired, params] = await Promise.all([myPolicies(actor), policyOffices(actor), manage ? retiredPolicies(actor) : [], props.searchParams]);
  const saved = first(params.saved);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Policies</h1>
          <p className="t-muted">What AIESEC in Lebanon asks its members to agree to.</p>
        </div>
        {manage && (
          <ButtonLink href="/app/policies/new" variant="secondary">
            <Plus className="ic" aria-hidden />
            Add a policy
          </ButtonLink>
        )}
      </div>
      {offices.length > 0 && <PolicyTabs current="yours" />}
      <div className={s.narrow}>
        {saved && policies.some((p) => p.id === saved) && (
          <div className="alert alert-success" role="status">
            <CircleCheck className="ic" aria-hidden />
            <p>Policy saved.</p>
          </div>
        )}
        {policies.length === 0 && (
          <section className="card">
            <p className={s.body}>Nothing to accept right now.</p>
          </section>
        )}
        {policies.map((p) => (
          <article key={p.id} id={`policy-${p.id}`} className={`card ${s.policy}`} aria-labelledby={`title-${p.id}`}>
            <div className="card-head">
              <h2 id={`title-${p.id}`}>{p.title}</h2>
              <Standing policy={p} />
            </div>
            <div className={s.body}>
              <p className={s.meta}>
                For {POLICY_AUDIENCES[p.audience].toLowerCase()}. Updated {shortDate(p.updatedAt)}.
              </p>
              <p className={s.text}>{p.body}</p>
              {p.link && (
                <a href={p.link} target="_blank" rel="noopener noreferrer" className={s.external}>
                  Read the full policy
                  <ExternalLink className="ic" aria-hidden />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
              {(p.required && !p.acceptedAt) || manage ? (
                <div className={s.actions}>
                  {p.required && !p.acceptedAt && (
                    <form action={acceptPolicyAction.bind(null, p.id)}>
                      <button type="submit" className={buttonClass({ variant: "primary" })}>
                        I accept<span className="sr-only"> {p.title}</span>
                      </button>
                    </form>
                  )}
                  {manage && (
                    <Link href={`/app/policies/${p.id}`} className={buttonClass({ variant: "ghost" })}>
                      Edit<span className="sr-only"> {p.title}</span>
                    </Link>
                  )}
                </div>
              ) : null}
            </div>
          </article>
        ))}
        {retired.length > 0 && (
          <section className="card" aria-labelledby="retired">
            <div className="card-head">
              <h2 id="retired">Retired</h2>
            </div>
            <ul className={s.list}>
              {retired.map((p) => (
                <li key={p.id}>
                  <div className={s.itemHead}>
                    <h3>{p.title}</h3>
                    <form action={retirePolicyAction.bind(null, p.id, false)}>
                      <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                        Bring back<span className="sr-only"> {p.title}</span>
                      </button>
                    </form>
                  </div>
                  <span className="t-sm t-muted">Nobody is asked to accept it. Retired {shortDate(p.retiredAt!)}.</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
