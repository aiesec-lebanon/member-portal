import { describe, expect, it } from "vitest";

import { ClickUpError, clickupClient } from "@/lib/clickup/client";

const BASE = "https://clickup.test/api/v2";
const task = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: ` Task ${id} `,
  status: { status: "in progress", type: "custom" },
  assignees: [{ id: 1, username: "Dana", email: "Dana@Example.org" }],
  date_done: null,
  date_closed: null,
  date_updated: "1765800000000",
  due_date: "1765900000000",
  time_estimate: 5400000,
  ...extra,
});

function fake(routes: Record<string, unknown>, calls: string[] = []) {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(`${url} ${(init?.headers as Record<string, string>).Authorization}`);
    const body = routes[url.replace(BASE, "")];
    if (typeof body === "number") return new Response("{}", { status: body });
    return body === undefined ? new Response("{}", { status: 404 }) : Response.json(body);
  }) as typeof fetch;
}

describe("ClickUp client", () => {
  it("sends the token as is and reads the account", async () => {
    const calls: string[] = [];
    const me = await clickupClient("pk_token", fake({ "/user": { user: { id: 9, username: "platforms", email: "p@example.org" } } }, calls), BASE).me();
    expect(me).toMatchObject({ id: 9, username: "platforms" });
    expect(calls).toEqual([`${BASE}/user pk_token`]);
  });

  it("names a list by space and folder, with its statuses", async () => {
    const client = clickupClient("pk_token", fake({ "/list/42": { id: "42", name: "Sprint", space: { name: "IM" }, folder: { name: "Q1", hidden: false }, statuses: [{ status: "done", type: "closed", color: "#000" }] } }), BASE);
    expect(await client.list("42")).toEqual({ name: "Sprint", path: "IM / Q1", statuses: [{ name: "done", type: "closed" }] });
  });

  it("reads every page and skips tasks it can't read", async () => {
    const first = Array.from({ length: 100 }, (_, i) => task(`a${i}`));
    const client = clickupClient(
      "pk_token",
      fake({
        "/list/42/task?include_closed=true&subtasks=true&page=0": { tasks: first, last_page: false },
        "/list/42/task?include_closed=true&subtasks=true&page=1": { tasks: [task("b1"), { id: "bad id!" }], last_page: true },
      }),
      BASE,
    );
    const tasks = await client.tasks("42");
    expect(tasks).toHaveLength(101);
    expect(tasks.at(-1)).toEqual({
      id: "b1",
      name: "Task b1",
      status: "in progress",
      assignees: [{ id: 1, username: "Dana", email: "Dana@Example.org" }],
      doneAt: null,
      closedAt: null,
      updatedAt: 1765800000000,
      dueAt: 1765900000000,
      estimateMs: 5400000,
    });
  });

  it("names what went wrong", async () => {
    const codes = async (status: number) => clickupClient("pk_token", fake({ "/user": status }), BASE).me().catch((e: ClickUpError) => e.code);
    expect(await codes(401)).toBe("token");
    expect(await codes(403)).toBe("access");
    expect(await codes(429)).toBe("rate_limit");
    expect(await codes(500)).toBe("unexpected");
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(clickupClient("pk_token", down, BASE).me()).rejects.toMatchObject({ code: "unreachable" });
    await expect(clickupClient("pk_token", fake({ "/user": { nope: true } }), BASE).me()).rejects.toMatchObject({ code: "unexpected" });
  });
});
