import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, CheckField, SaveButton, SelectField } from "@/components/app/forms";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { clickupList, clickupSetup } from "@/lib/data/clickup";

import s from "../../platform.module.css";
import { updateListAction } from "../actions";
import c from "../clickup.module.css";

export const metadata: Metadata = { title: "ClickUp list" };
export const maxDuration = 60;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default async function ClickUpListPage(props: PageProps<"/app/admin/clickup/[id]">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "platform.manage" })) notFound();
  const { id } = await props.params;
  if (!/^\d{1,20}$/.test(id)) notFound();
  const [list, setup] = await Promise.all([clickupList(actor, id), clickupSetup(actor)]);
  if (!list) notFound();
  const account = setup.lists.find((l) => l.id === id)?.account?.id;

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/app/admin/clickup" className={c.back}>
            <ArrowLeft className="ic" aria-hidden />
            ClickUp
          </Link>
          <h1 className="t-title">{list.name}</h1>
          {list.path && <p className="t-muted">{list.path}</p>}
        </div>
      </div>

      <div className={s.stack}>
        <section className="card" aria-labelledby="settings">
          <div className="card-head">
            <h2 id="settings">Settings</h2>
          </div>
          <ActionForm action={updateListAction.bind(null, list.id)} className={c.form}>
            <div className={c.row}>
              <SelectField name="officeId" label="Committee" hint="Its hours count for this committee." value={String(list.officeId)} options={setup.committees.map((o) => ({ value: String(o.id), label: o.label }))} />
              <SelectField
                name="accountId"
                label="Read with"
                value={account ?? ""}
                options={[...(account ? [] : [{ value: "", label: "Pick an account" }]), ...setup.accounts.map((a) => ({ value: a.id, label: a.username }))]}
              />
            </div>
            <fieldset className={c.statuses}>
              <legend>Counts as delivered</legend>
              <p className={c.sub}>A task counts on the first day it reaches one of these.</p>
              {list.statuses.map((status) => (
                <CheckField key={status.name} name={`done:${status.name}`} label={capital(status.name)} checked={list.doneStatuses.includes(status.name)} />
              ))}
            </fieldset>
            <div>
              <SaveButton busy="Saving and syncing">Save</SaveButton>
            </div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
