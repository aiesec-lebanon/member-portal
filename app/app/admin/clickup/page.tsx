import { CircleAlert, CircleCheck, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm, FormStateProvider, SaveButton, SelectField, TextField } from "@/components/app/forms";
import { buttonClass } from "@/components/ui/Button";
import { MC_OFFICE_ID } from "@/lib/access/offices";
import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { SYNC_ERRORS } from "@/lib/clickup/rules";
import { clickupSetup } from "@/lib/data/clickup";
import { dayMonthUtc, shortDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

import { first } from "../../people/shared";
import s from "../platform.module.css";
import { addAccountAction, connectListAction, linkUserAction, removeAccountAction, removeListAction, resetUserAction, syncClickUpAction, unlinkUserAction } from "./actions";
import c from "./clickup.module.css";

export const metadata: Metadata = { title: "ClickUp" };
// Connecting a list and Sync now both read ClickUp.
export const maxDuration = 60;

const DONE = {
  account: "Token saved. It's encrypted and won't be shown again.",
  list: "List connected and synced.",
  saved: "List saved and synced.",
  removed: "Removed.",
} as const;

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Confirm({ label, what, children, action }: { label: string; what: string; children: string; action: () => Promise<void> }) {
  return (
    <details className={c.confirm}>
      <summary className={buttonClass({ variant: "ghost", size: "sm" })}>
        {label}
        <span className="sr-only"> {what}</span>
      </summary>
      <form action={action} className={c.confirmBody}>
        <p>{children}</p>
        <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
          {label} {what}
        </button>
      </form>
    </details>
  );
}

export default async function ClickUpPage(props: PageProps<"/app/admin/clickup">) {
  const actor = await requireActor({ admin: true });
  if (!can(actor, { action: "platform.manage" })) notFound();
  const [setup, params] = await Promise.all([clickupSetup(actor), props.searchParams]);
  const done = DONE[first(params.done) as keyof typeof DONE];
  const synced = first(params.synced);
  const failed = Number(first(params.failed) ?? 0);
  const busy = Number(first(params.busy) ?? 0);
  const now = new Date();
  const accountOptions = setup.accounts.map((a) => ({ value: a.id, label: a.username }));
  const memberGroups = setup.people.map((g) => ({ label: g.label, options: g.people.map((p) => ({ value: String(p.id), label: p.fullName })) }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-title">ClickUp</h1>
          <p className="t-muted">Delivered tasks from these lists count as volunteer hours. Team leaders set the hours on tasks that have no ClickUp estimate.</p>
        </div>
      </div>

      <div className={s.stack}>
        {!setup.canSeal && (
          <div className="alert alert-warning" role="status">
            <CircleAlert className="ic" aria-hidden />
            <p>Set SECRETS_KEY in Vercel before saving a token. It encrypts the tokens; README, Deploying, explains how to make one.</p>
          </div>
        )}
        {done && (
          <div className="alert alert-success" role="status">
            <CircleCheck className="ic" aria-hidden />
            <p>{done}</p>
          </div>
        )}
        {synced !== undefined && (
          <div className={`alert ${failed > 0 ? "alert-warning" : "alert-success"}`} role="status">
            {failed > 0 ? <CircleAlert className="ic" aria-hidden /> : <CircleCheck className="ic" aria-hidden />}
            <p>
              Synced {plural(Number(synced), "task", "tasks")}.{failed > 0 && ` ${plural(failed, "list", "lists")} failed: see Last sync below.`}
              {busy > 0 && ` ${plural(busy, "list was", "lists were")} already syncing.`}
            </p>
          </div>
        )}

        <section className={cn("card", s.tableCard)} aria-labelledby="lists">
          <div className="card-head">
            <h2 id="lists">Lists</h2>
            {setup.lists.length > 0 && (
              <form action={syncClickUpAction}>
                <SaveButton size="md" busy="Syncing">
                  <RefreshCw className="ic" aria-hidden />
                  Sync now
                </SaveButton>
              </form>
            )}
          </div>
          {setup.lists.length > 0 && (
            <div className={s.tableScroll} role="region" aria-labelledby="lists" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">List</th>
                    <th scope="col">Committee</th>
                    <th scope="col">Counts when</th>
                    <th scope="col">Last sync</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {setup.lists.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <Link href={`/app/admin/clickup/${l.id}`} className={c.name}>
                          {l.name}
                        </Link>
                        <span className={c.sub}>{[l.path, plural(l.tasks, "task", "tasks")].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className={s.nowrap}>{l.office.label}</td>
                      <td>{l.doneStatuses.length === 0 ? <span className="tag tag-warning">No status picked</span> : l.doneStatuses.map(capital).join(", ")}</td>
                      <td>
                        {l.syncingSince && now.getTime() - l.syncingSince.getTime() < 10 * 60_000 ? (
                          <span className="tag tag-blue">Syncing</span>
                        ) : l.syncError ? (
                          <>
                            <span className="tag tag-danger">Failed</span>
                            <span className={c.sub}>{SYNC_ERRORS[l.syncError] ?? SYNC_ERRORS.unexpected}</span>
                          </>
                        ) : l.syncedAt ? (
                          <span className={s.nowrap}>{shortDateTime(l.syncedAt)}</span>
                        ) : (
                          <span className={c.sub}>Not yet</span>
                        )}
                        {!l.account && <span className={c.sub}>{SYNC_ERRORS.no_account}</span>}
                      </td>
                      <td className={s.nowrap}>
                        <Link href={`/app/admin/clickup/${l.id}`} className={buttonClass({ variant: "ghost", size: "sm" })}>
                          Edit<span className="sr-only"> {l.name}</span>
                        </Link>
                        <Confirm label="Remove" what={l.name} action={removeListAction.bind(null, l.id)}>
                          Stops syncing it. Hours from delivered tasks stay.
                        </Confirm>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {setup.accounts.length === 0 ? (
            <p className={s.empty}>Save a ClickUp token below, then connect its lists here.</p>
          ) : (
            <ActionForm action={connectListAction} className={c.form}>
              <h3>Connect a list</h3>
              <TextField name="link" label="List link or ID" hint="Open the list in ClickUp and copy the address from your browser." value="" max={500} required />
              <div className={c.row}>
                <SelectField name="accountId" label="Read with" value={setup.accounts[0].id} options={accountOptions} />
                <SelectField name="officeId" label="Committee" hint="Its hours count for this committee." value={String(MC_OFFICE_ID)} options={setup.committees.map((o) => ({ value: String(o.id), label: o.label }))} />
              </div>
              <div>
                <SaveButton busy="Connecting">Connect list</SaveButton>
              </div>
            </ActionForm>
          )}
        </section>

        <section className="card" aria-labelledby="accounts">
          <div className="card-head">
            <h2 id="accounts">Accounts</h2>
          </div>
          <p className={c.intro}>The portal reads ClickUp with an account&apos;s personal token. One account can read every list in the workspaces it belongs to.</p>
          {setup.accounts.length > 0 && (
            <ul className={c.rows}>
              {setup.accounts.map((a) => (
                <li key={a.id}>
                  <div>
                    <strong>{a.username}</strong>
                    <span className={c.sub}>
                      {plural(a.lists, "list", "lists")} · saved {dayMonthUtc(a.createdAt)}
                    </span>
                  </div>
                  <Confirm label="Remove" what={`${a.username}'s token`} action={removeAccountAction.bind(null, a.id)}>
                    {a.lists > 0 ? "Its lists stop syncing until you pick another account for them." : "The token is deleted."}
                  </Confirm>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={addAccountAction} className={c.form}>
            <h3>{setup.accounts.length === 0 ? "Save a token" : "Save another token"}</h3>
            <TextField
              name="token"
              label="Personal API token"
              hint="In ClickUp: your avatar, Settings, Apps, API Token. Saving the same account again replaces its token."
              type="password"
              autoComplete="off"
              value=""
              max={210}
              required
            />
            <div>
              <SaveButton busy="Checking with ClickUp">Save token</SaveButton>
            </div>
          </ActionForm>
        </section>

        <section className="card" aria-labelledby="people">
          <div className="card-head">
            <h2 id="people">People</h2>
          </div>
          <p className={c.intro}>Assignees are matched to members by the email on their portal profile. Link anyone that didn&apos;t match.</p>
          {setup.unlinked.length === 0 ? (
            <p className={s.empty}>{setup.linked.length === 0 ? "People show up here after the first sync." : "Everyone is linked."}</p>
          ) : (
            <ul className={c.rows}>
              {setup.unlinked.map((u) => (
                <li key={u.id}>
                  <div>
                    <strong>{u.email ?? u.username ?? `ClickUp user ${u.id}`}</strong>
                    <span className={c.sub}>
                      {[u.email && u.username, plural(u.tasks, "task", "tasks"), u.linked && "marked as not a member"].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <div className={c.link}>
                    <form action={linkUserAction.bind(null, u.id)} className={c.link}>
                      <FormStateProvider state={null}>
                        <SelectField
                          name="personId"
                          label={`Member for ${u.email ?? u.username ?? u.id}`}
                          hideLabel
                          value=""
                          options={[{ value: "", label: "Pick a member" }, ...(u.linked ? [] : [{ value: "none", label: "Not a member" }])]}
                          groups={memberGroups}
                        />
                      </FormStateProvider>
                      <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                        Link
                      </button>
                    </form>
                    {u.linked && (
                      <form action={resetUserAction.bind(null, u.id)}>
                        <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                          Match by email<span className="sr-only"> for {u.email ?? u.username}</span>
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {setup.linked.length > 0 && (
            <details className={c.linked}>
              <summary>Linked people ({setup.linked.length})</summary>
              <ul className={c.rows}>
                {setup.linked.map((u) => (
                  <li key={u.id}>
                    <div>
                      <strong>{u.person.fullName}</strong>
                      <span className={c.sub}>
                        {u.email ?? u.username} · {u.linked ? "linked by an admin" : "matched by email"}
                      </span>
                    </div>
                    <form action={unlinkUserAction.bind(null, u.id)}>
                      <button type="submit" className={buttonClass({ variant: "ghost", size: "sm" })}>
                        Unlink<span className="sr-only"> {u.person.fullName}</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </>
  );
}
