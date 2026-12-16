import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { AUDIT_PAGE_SIZE, type AuditAction, listAuditEvents } from "@/lib/data/audit";
import { shortDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import styles from "../privacy/requests.module.css";

export const metadata: Metadata = { title: "Audit log" };

const ACTIONS: Record<AuditAction, string> = {
  "auth.sign_in": "Signed in",
  "auth.denied": "Sign-in refused",
  "privacy.export": "Downloaded their data",
  "privacy.request": "Sent a privacy request",
  "privacy.close": "Closed a privacy request",
  "content.create": "Added site content",
  "content.update": "Edited site content",
  "content.delete": "Deleted site content",
  "content.reorder": "Reordered site content",
  "content.show": "Showed site content",
  "content.hide": "Hid site content",
  "offer.create": "Added a partner offer",
  "offer.update": "Edited a partner offer",
  "offer.delete": "Deleted a partner offer",
  "person.details_update": "Changed their details",
  "forms.test": "Application form sent a test",
  "recruitment.receive": "Application received",
  "recruitment.move": "Moved an applicant to a step",
  "recruitment.decide": "Recorded a decision",
  "recruitment.transfer": "Moved an applicant to another LC",
  "recruitment.add_kept": "Added a kept applicant to the round",
  "recruitment.schedule": "Set an interview",
  "recruitment.task_link": "Added a task answer",
  "recruitment.score": "Saved a scorecard",
  "recruitment.setup": "Changed recruitment setup",
  "recruitment.round": "Changed the rounds",
  "recruitment.cvs_done": "Cleared the CVs to delete",
  "recruitment.delete": "Deleted an application at the applicant's request",
  "onboarding.setup": "Changed onboarding checklists",
  "access.update": "Changed access",
  "view_as.start": "Started viewing as another role",
  "view_as.stop": "Stopped viewing as another role",
  "policy.save": "Saved a policy",
  "policy.retire": "Retired a policy",
  "policy.restore": "Brought back a policy",
  "case.raise": "Raised a concern",
  "case.open": "Opened a case",
  "case.note": "Added a note to a case",
  "case.take": "Took a case",
  "case.move": "Moved a case to the MC",
  "case.close": "Closed a case",
  "case.reopen": "Reopened a case",
  "case.link": "Linked someone to a case",
  "case.unlink": "Unlinked someone from a case",
  "case.delete": "Deleted a case",
  "calendar.link": "Made a calendar link",
  "calendar.unlink": "Turned off their calendar link",
  "sync.run": "Ran the member sync",
  "bug.status": "Changed a bug report's status",
  "clickup.account": "Saved or removed a ClickUp token",
  "clickup.list": "Connected, edited or removed a ClickUp list",
  "clickup.link": "Linked a ClickUp person to a member",
  "clickup.sync": "Ran the ClickUp sync",
};
const TARGETS: Record<string, string> = {
  person: "Person",
  privacy_request: "Privacy request",
  content_item: "Site content",
  testimonial: "Member quote",
  site_text: "Page text",
  offer: "Partner offer",
  application: "Application",
  round: "Round",
  office: "Committee",
  policy: "Policy",
  case: "Case",
};

const parseDate = (value: string | string[] | undefined) => {
  const date = typeof value === "string" ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
};

export default async function AuditLogPage(props: PageProps<"/app/admin/audit">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "audit.read" })) notFound();

  const before = parseDate((await props.searchParams).before);
  const events = await listAuditEvents(actor, before);
  const older = events.length === AUDIT_PAGE_SIZE ? events[events.length - 1].at.toISOString() : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">Audit log</h1>
        </div>
      </div>
      <div className={cn("card", styles.tableCard)}>
        {events.length === 0 ? (
          <p className={styles.empty}>Nothing recorded {before ? "before this point" : "yet"}.</p>
        ) : (
          <div className={styles.tableScroll} role="region" aria-label="Audit log" tabIndex={0}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Who</th>
                  <th scope="col">What</th>
                  <th scope="col">About</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td>{shortDateTime(e.at)}</td>
                    <td>{e.actorName ?? (e.actorPersonId === null ? "System" : `EXPA ${e.actorPersonId}`)}</td>
                    <td>{ACTIONS[e.action as AuditAction] ?? e.action}</td>
                    <td>{e.targetType ? `${TARGETS[e.targetType] ?? e.targetType} ${e.targetId?.slice(0, 8) ?? ""}` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {(before || older) && (
        <div className={styles.pager}>
          {before ? <Link href="/app/admin/audit">Back to newest</Link> : <span />}
          {older && (
            <Link href={`/app/admin/audit?before=${encodeURIComponent(older)}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
              Older <ArrowRight className="ic" aria-hidden />
            </Link>
          )}
        </div>
      )}
    </>
  );
}
