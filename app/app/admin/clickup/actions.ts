"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireActor } from "@/lib/auth/server";
import { addAccount, type ConnectProblem, connectList, linkUser, removeAccount, removeList, resetUser, syncClickUpNow, updateList } from "@/lib/data/clickup";
import { type FormState, formValues } from "@/lib/forms";

const PAGE = "/app/admin/clickup";

const PROBLEMS: Record<ConnectProblem, { field?: string; text: string }> = {
  no_key: { text: "Set SECRETS_KEY in Vercel first: it encrypts the tokens." },
  shape: { field: "token", text: "Paste a personal token. It starts with pk_." },
  token: { field: "token", text: "ClickUp didn't accept this token. Copy it again from ClickUp." },
  link: { field: "link", text: "Paste the list's link from ClickUp, or its ID." },
  taken: { field: "link", text: "This list is already connected." },
  account: { field: "accountId", text: "This account's token can't be opened. Save its token again." },
  access: { field: "link", text: "This account can't open that list. Use an account in the list's workspace." },
  rate_limit: { text: "ClickUp asked to slow down. Try again in a minute." },
  unreachable: { text: "ClickUp didn't answer. Try again in a minute." },
  unexpected: { text: "That didn't work. Try again." },
};

const stateFor = (problem: ConnectProblem, values: Record<string, string>): FormState => {
  const { field, text } = PROBLEMS[problem];
  return field ? { errors: { [field]: text }, values } : { errors: {}, values, message: text };
};

const uuid = z.uuid();
const id = z.coerce.number().int().positive();
const listId = z.string().regex(/^\d{1,20}$/);

// The token is never sent back to the form.
export async function addAccountAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const problem = await addAccount(actor, String(formData.get("token") ?? "").trim());
  if (problem) return stateFor(problem, {});
  redirect(`${PAGE}?done=account`);
}

export async function removeAccountAction(accountId: string): Promise<void> {
  await removeAccount(await requireActor({ admin: true }), uuid.parse(accountId));
  redirect(`${PAGE}?done=removed`);
}

const listSchema = z.object({ link: z.string().max(500), accountId: z.string(), officeId: id });

export async function connectListAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const values = formValues(formData);
  const parsed = listSchema.safeParse(values);
  if (!parsed.success || !uuid.safeParse(parsed.data.accountId).success) return stateFor("unexpected", values);
  const problem = await connectList(actor, parsed.data);
  if (problem) return stateFor(problem, values);
  redirect(`${PAGE}?done=list`);
}

export async function updateListAction(list: string, _: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor({ admin: true });
  const officeId = id.safeParse(formData.get("officeId"));
  const accountId = uuid.safeParse(formData.get("accountId"));
  if (!officeId.success) return stateFor("unexpected", formValues(formData));
  const doneStatuses = [...formData.keys()].filter((k) => k.startsWith("done:")).map((k) => k.slice(5));
  await updateList(actor, listId.parse(list), { officeId: officeId.data, accountId: accountId.success ? accountId.data : null, doneStatuses });
  redirect(`${PAGE}?done=saved`);
}

export async function removeListAction(list: string): Promise<void> {
  await removeList(await requireActor({ admin: true }), listId.parse(list));
  redirect(`${PAGE}?done=removed`);
}

export async function linkUserAction(userId: number, formData: FormData): Promise<void> {
  const value = String(formData.get("personId") ?? "");
  if (value === "") return;
  await linkUser(await requireActor({ admin: true }), id.parse(userId), value === "none" ? null : id.parse(value));
  revalidatePath(PAGE);
}

export async function unlinkUserAction(userId: number): Promise<void> {
  await linkUser(await requireActor({ admin: true }), id.parse(userId), null);
  revalidatePath(PAGE);
}

export async function resetUserAction(userId: number): Promise<void> {
  await resetUser(await requireActor({ admin: true }), id.parse(userId));
  revalidatePath(PAGE);
}

export async function syncClickUpAction(): Promise<void> {
  const result = await syncClickUpNow(await requireActor({ admin: true }));
  redirect(`${PAGE}?synced=${result.tasks}&failed=${result.failed}&busy=${result.busy}`);
}
