import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { buttonClass } from "@/components/ui/Button";
import { can } from "@/lib/access/policy";
import { AREAS, FIXED, NATIONAL_RIGHTS, RIGHTS, ROLES } from "@/lib/access/rights";
import { requireActor } from "@/lib/auth/server";
import { getAccessMatrix } from "@/lib/data/access";

import { first } from "../../people/shared";
import { saveAccessAction } from "./actions";
import s from "./access.module.css";

export const metadata: Metadata = { title: "Access" };

function Rows({ national, has }: { national: boolean; has: (role: string, right: string) => boolean }) {
  return ROLES.filter((r) => r.national === national).map((role) => (
    <tr key={role.key}>
      <th scope="row">{role.label}</th>
      {RIGHTS.map((right) => {
        if (!national && NATIONAL_RIGHTS.has(right.key)) {
          return (
            <td key={right.key} className={s.cell}>
              <span className="t-subtle" aria-label="Not available">
                –
              </span>
            </td>
          );
        }
        const fixed = role.key === FIXED.role && right.key === FIXED.right;
        return (
          <td key={right.key} className={s.cell}>
            <input
              type="checkbox"
              className={s.box}
              name="right"
              value={`${role.key}:${right.key}`}
              defaultChecked={fixed || has(role.key, right.key)}
              disabled={fixed}
              aria-label={`${role.label}: ${right.label}`}
              title={fixed ? "The IM always keeps this page" : undefined}
            />
          </td>
        );
      })}
    </tr>
  ));
}

export default async function AccessPage(props: PageProps<"/app/admin/access">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "access.edit" })) notFound();
  const matrix = await getAccessMatrix(actor);
  const has = (role: string, right: string) => matrix.some((r) => r.role === role && r.right === right);
  const saved = first((await props.searchParams).saved) === "1";

  return (
    <form action={saveAccessAction}>
      <div className="page-head">
        <h1 className="t-title">Access</h1>
        <button type="submit" className={buttonClass({})}>
          Save
        </button>
      </div>
      {saved && (
        <div className={`alert alert-info ${s.notice}`} role="status">
          <CircleCheck className="ic" aria-hidden />
          <p>Saved. It applies from each person&apos;s next page.</p>
        </div>
      )}
      <div className={s.scroll}>
        <table className={`data-table ${s.matrix}`}>
          <thead>
            <tr className={s.areas}>
              <td />
              {AREAS.map((a, i) =>
                a.label ? (
                  <th key={a.label} colSpan={a.span} scope="colgroup">
                    {a.label}
                  </th>
                ) : (
                  <td key={i} colSpan={a.span} />
                ),
              )}
            </tr>
            <tr>
              <th scope="col">Role</th>
              {RIGHTS.map((r) => (
                <th key={r.key} scope="col" className={s.cell}>
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className={s.group}>
              <th colSpan={RIGHTS.length + 1} scope="rowgroup">
                <div className={s.groupLabel}>
                  Member Committee <span>Every LC</span>
                </div>
              </th>
            </tr>
            <Rows national has={has} />
            <tr className={s.group}>
              <th colSpan={RIGHTS.length + 1} scope="rowgroup">
                <div className={s.groupLabel}>
                  Local committees <span>Their own LC</span>
                </div>
              </th>
            </tr>
            <Rows national={false} has={has} />
          </tbody>
        </table>
      </div>
      <p className={`t-sm t-muted ${s.below}`}>Admins edit the public site and this page. Privacy requests and the audit log stay with the MCVP or MCM IM.</p>
    </form>
  );
}
