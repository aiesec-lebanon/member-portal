import { beirutDay } from "@/lib/format";

export const MAX_MINUTES = 12_000;
export const MAX_HOURS = MAX_MINUTES / 60;
// ClickUp's Done and Closed status groups.
const DELIVERED_TYPES = ["done", "closed"];

export type ListStatus = { name: string; type: string };

export const TOKEN_SHAPE = /^pk_[A-Za-z0-9_]{8,200}$/;

// The bare ID, a list link (…/v/li/901817261050) or a view of the list (…/v/b/6-901817261050-2).
export function listIdFrom(input: string): string | null {
  const text = input.trim();
  if (/^\d{1,20}$/.test(text)) return text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !/(^|\.)clickup\.com$/.test(url.hostname)) return null;
  const match = url.pathname.match(/\/li\/(\d{1,20})(?:\/|$)/) ?? url.pathname.match(/\/v\/[a-z]+\/\d+-(\d{1,20})-\d+(?:\/|$)/);
  return match?.[1] ?? null;
}

export const defaultDelivered = (statuses: ListStatus[]) => statuses.filter((s) => DELIVERED_TYPES.includes(s.type)).map((s) => s.name);

export const isDelivered = (status: string, delivered: string[]) => delivered.some((d) => d.toLowerCase() === status.toLowerCase());

export function estimateMinutes(ms: number | null): number | null {
  if (!ms || !Number.isFinite(ms)) return null;
  const minutes = Math.round(ms / 60_000);
  return minutes >= 1 && minutes <= MAX_MINUTES ? minutes : null;
}

type Dates = { doneAt: number | null; closedAt: number | null; updatedAt: number | null };

// The first day seen delivered: ClickUp's own done date when it has one, else the last update; the earliest while it stays delivered.
export function deliveredOn(delivered: boolean, dates: Dates, kept: Date | null, now: Date): Date | null {
  if (!delivered) return null;
  const days = [dates.doneAt, dates.closedAt].filter((ms): ms is number => ms !== null).map((ms) => beirutDay(new Date(ms)));
  if (kept) days.push(kept);
  if (days.length === 0) return beirutDay(dates.updatedAt === null ? now : new Date(dates.updatedAt));
  return new Date(Math.min(...days.map((d) => d.getTime())));
}

export const hoursFor = (minutes: number | null, estimate: number | null) => minutes ?? estimate;

// Quarter hours from 0.25 to 200. Blank clears.
export function minutesFrom(text: string): number | null | "invalid" {
  const value = text.trim().replace(",", ".");
  if (value === "") return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return "invalid";
  const minutes = Math.round(Number(value) * 60);
  return minutes >= 15 && minutes <= MAX_MINUTES && minutes % 15 === 0 ? minutes : "invalid";
}

export const taskUrl = (id: string) => `https://app.clickup.com/t/${encodeURIComponent(id)}`;

export const SYNC_ERRORS: Record<string, string> = {
  token: "ClickUp refused the token. It may have been regenerated, or the account lost access to this list.",
  access: "The account can't open this list any more.",
  rate_limit: "ClickUp asked to slow down. The next sync tries again.",
  unreachable: "ClickUp didn't answer. The next sync tries again.",
  unexpected: "ClickUp sent something the portal couldn't read.",
  no_key: "SECRETS_KEY isn't set, so the saved token can't be opened.",
  broken: "The saved token can't be opened. Save the account's token again.",
  no_account: "Its account was removed. Pick another account.",
};
