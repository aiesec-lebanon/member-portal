type Reply = { status?: number; data?: unknown; errors?: { message: string }[] };
type Handler = (variables: Record<string, unknown>) => Reply;

export type StubCall = { operation: string; variables: Record<string, unknown>; authorization: string | null };

// A fake GIS GraphQL endpoint, answering by operation name.
export function gisStub(handlers: Record<string, Handler>) {
  const calls: StubCall[] = [];
  const fetch = (async (_url: string, init: RequestInit) => {
    const { operationName, variables } = JSON.parse(init.body as string) as { operationName: string; variables: Record<string, unknown> };
    calls.push({ operation: operationName, variables, authorization: new Headers(init.headers).get("authorization") });
    const handler = handlers[operationName];
    const reply = handler ? handler(variables) : { status: 400, errors: [{ message: `no stub for ${operationName}` }] };
    return new Response(JSON.stringify({ data: reply.data ?? null, errors: reply.errors }), {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

export function gisPosition(overrides: Record<string, unknown> = {}) {
  return {
    id: 901,
    title: "LCVP Talent Management",
    status: "active",
    start_date: "2026-08-01",
    end_date: "2027-07-31",
    office: { id: 1001, name: "AIESEC in LAU", tag: "LC", parent: { id: 182 } },
    role: { name: "Vice President" },
    function: { name: "Talent Management" },
    ...overrides,
  };
}
