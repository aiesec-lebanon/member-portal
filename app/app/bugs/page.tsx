import { CircleCheck, ImageIcon } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";

import { ActionForm, ImageField, SaveButton, TextField } from "@/components/app/forms";
import { requireActor } from "@/lib/auth/server";
import { myBugReports } from "@/lib/data/bugs";
import { shortDate } from "@/lib/format";
import { BUG_STATUS, BUG_TAG, IMAGE_MAX_BYTES, IMAGE_MAX_SIDE, pageFrom } from "@/lib/platform/bugs";

import { first } from "../people/shared";
import { reportBugAction } from "./actions";
import s from "./bugs.module.css";

export const metadata: Metadata = { title: "Report a problem" };

export default async function BugsPage(props: PageProps<"/app/bugs">) {
  const actor = await requireActor();
  const [reports, params, h] = await Promise.all([myBugReports(actor), props.searchParams, headers()]);
  const sent = first(params.sent) === "1";
  const where = pageFrom(h.get("referer"), h.get("host")) ?? "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Report a problem</h1>
          <p className="t-muted">Something in the portal broken or confusing? Tell the admins what happened.</p>
        </div>
      </div>
      <div className={s.layout}>
        <div className={s.stack}>
          {sent && (
            <div className="alert alert-success" role="status">
              <CircleCheck className="ic" aria-hidden />
              <p>Sent. You&apos;ll see below when an admin looks into it.</p>
            </div>
          )}
          <section className="card" aria-labelledby="report">
            <div className="card-head">
              <h2 id="report">Your report</h2>
            </div>
            <ActionForm action={reportBugAction} className={s.body}>
              <TextField name="what" label="What went wrong" hint="What you did, what you expected, and what happened instead." value="" long max={3000} required />
              <TextField name="page" label="Where it happened" hint="The page you were on, if you know it." value={where} max={300} />
              <ImageField
                name="image"
                label="Screenshot"
                hint={`Optional. Up to ${IMAGE_MAX_BYTES / 1024 / 1024} MB. Leave out other people's details where you can.`}
                maxBytes={IMAGE_MAX_BYTES}
                maxSide={IMAGE_MAX_SIDE}
              />
              <div>
                <SaveButton busy="Sending">Send report</SaveButton>
              </div>
            </ActionForm>
          </section>
        </div>
        <section className="card" aria-labelledby="yours">
          <div className="card-head">
            <h2 id="yours">Your reports</h2>
          </div>
          {reports.length === 0 ? (
            <p className={s.empty}>Reports you send show here, with what the admins did about them.</p>
          ) : (
            <ul className={s.list}>
              {reports.map((r) => (
                <li key={r.id}>
                  <div className={s.itemHead}>
                    <p className={s.clamp}>{r.what}</p>
                    <span className={`tag ${BUG_TAG[r.status]}`}>{BUG_STATUS[r.status]}</span>
                  </div>
                  <span className={s.meta}>
                    {shortDate(r.createdAt)}
                    {r.image && (
                      <>
                        <ImageIcon className="ic" aria-hidden />
                        With a screenshot
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
