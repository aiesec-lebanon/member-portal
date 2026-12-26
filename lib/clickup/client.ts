import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import { log } from "@/lib/log";

// Closed set of read-only ClickUp calls. The token never leaves this module's requests.
const TIMEOUT_MS = 15_000;
const MAX_PAGES = 100;

export type ClickUpErrorCode = "token" | "access" | "rate_limit" | "unreachable" | "unexpected";

export class ClickUpError extends Error {
  constructor(
    readonly code: ClickUpErrorCode,
    readonly status?: number,
  ) {
    super(`ClickUp ${code}${status ? ` (${status})` : ""}`);
    this.name = "ClickUpError";
  }
}

const ms = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined || v === "" ? null : Number(v)))
  .transform((v) => (v !== null && Number.isFinite(v) ? v : null));
const person = z.object({ id: z.number().int().positive(), username: z.string().nullish(), email: z.string().nullish() });
const status = z.object({ status: z.string().trim().min(1).max(100), type: z.string().max(40) });

const meSchema = z.object({ user: person });
const listSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  space: z.object({ name: z.string() }).nullish(),
  folder: z.object({ name: z.string(), hidden: z.boolean().nullish() }).nullish(),
  statuses: z.array(status).default([]),
});
const taskSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  name: z.string(),
  status,
  assignees: z.array(person).default([]),
  date_done: ms,
  date_closed: ms,
  date_updated: ms,
  due_date: ms,
  time_estimate: ms,
});
const pageSchema = z.object({ tasks: z.array(z.unknown()), last_page: z.boolean().optional() });

export type ClickUpPerson = z.infer<typeof person>;
export type ClickUpTask = {
  id: string;
  name: string;
  status: string;
  assignees: ClickUpPerson[];
  doneAt: number | null;
  closedAt: number | null;
  updatedAt: number | null;
  dueAt: number | null;
  estimateMs: number | null;
};

export function clickupClient(token: string, fetcher: typeof fetch = fetch, base = env().CLICKUP_API_URL) {
  async function get(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetcher(`${base}${path}`, {
        headers: { Authorization: token, Accept: "application/json" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ClickUpError("unreachable");
    }
    if (response.status === 401) throw new ClickUpError("token", 401);
    if (response.status === 403 || response.status === 404) throw new ClickUpError("access", response.status);
    if (response.status === 429) throw new ClickUpError("rate_limit", 429);
    if (!response.ok) throw new ClickUpError("unexpected", response.status);
    try {
      return await response.json();
    } catch {
      throw new ClickUpError("unexpected");
    }
  }

  function parse<T>(schema: z.ZodType<T>, data: unknown): T {
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new ClickUpError("unexpected");
    return parsed.data;
  }

  return {
    async me() {
      return parse(meSchema, await get("/user")).user;
    },

    async list(id: string) {
      const list = parse(listSchema, await get(`/list/${encodeURIComponent(id)}`));
      const path = [list.space?.name, list.folder && !list.folder.hidden ? list.folder.name : null].filter(Boolean).join(" / ");
      return { name: list.name.slice(0, 300), path: path.slice(0, 300) || null, statuses: list.statuses.map((s) => ({ name: s.status, type: s.type })) };
    },

    // Every task, closed ones and subtasks included. Archived tasks are left out.
    async tasks(listId: string): Promise<ClickUpTask[]> {
      const tasks: ClickUpTask[] = [];
      for (let page = 0; page < MAX_PAGES; page++) {
        const batch = parse(pageSchema, await get(`/list/${encodeURIComponent(listId)}/task?include_closed=true&subtasks=true&page=${page}`));
        for (const raw of batch.tasks) {
          const task = taskSchema.safeParse(raw);
          if (!task.success) {
            log.warn("clickup.task_skipped", { listId });
            continue;
          }
          const t = task.data;
          tasks.push({
            id: t.id,
            name: t.name.trim().slice(0, 300) || t.id,
            status: t.status.status,
            assignees: t.assignees,
            doneAt: t.date_done,
            closedAt: t.date_closed,
            updatedAt: t.date_updated,
            dueAt: t.due_date,
            estimateMs: t.time_estimate,
          });
        }
        if (batch.last_page === true || batch.tasks.length < 100) return tasks;
      }
      return tasks;
    },
  };
}

export type ClickUpClient = ReturnType<typeof clickupClient>;
