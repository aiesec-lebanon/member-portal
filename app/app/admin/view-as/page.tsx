import { Eye } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ActionForm, SaveButton, SelectField } from "@/components/app/forms";
import { can } from "@/lib/access/policy";
import { ROLES } from "@/lib/access/rights";
import { requireActor } from "@/lib/auth/server";
import { viewAsChoices, viewAsEnabled } from "@/lib/auth/view-as";

import { startViewAsAction } from "./actions";
import s from "./view-as.module.css";

export const metadata: Metadata = { title: "View as" };

export default async function ViewAsPage() {
  if (!viewAsEnabled()) notFound();
  const actor = await requireActor({ admin: true });
  if (actor.viewing || !can(actor, { action: "access.edit" })) notFound();
  const { offices, functions } = await viewAsChoices();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">View as</h1>
          <p className="sub">See the portal as someone in another role would. Nothing can be saved while you view, and it ends after an hour. Only test copies have this page.</p>
        </div>
      </div>
      <section className="card card-pad">
        <ActionForm action={startViewAsAction} className={s.form}>
          <div className={s.fields}>
            <SelectField name="role" label="Role" value="lcvp_mxp" options={ROLES.map((r) => ({ value: r.key, label: r.label }))} />
            <SelectField
              name="officeId"
              label="Committee"
              hint="For LC roles"
              value={String(offices[0]?.id ?? "")}
              options={offices.map((o) => ({ value: String(o.id), label: o.label }))}
            />
            <SelectField
              name="fn"
              label="Function"
              hint="For roles named Other"
              value={functions[0] ?? ""}
              options={functions.map((f) => ({ value: f, label: f }))}
            />
          </div>
          <div>
            <SaveButton>
              <Eye className="ic" aria-hidden />
              View as
            </SaveButton>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
