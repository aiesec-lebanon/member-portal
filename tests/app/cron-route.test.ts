import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/cron/nightly/route";
import { runNightlyNow } from "@/lib/jobs/server";
import { hasBearer } from "@/lib/security/bearer";

const SECRET = "a".repeat(32);

vi.mock("@/lib/env", () => ({ env: () => ({ CRON_SECRET: SECRET }) }));
vi.mock("@/lib/jobs/server", () => ({ runNightlyNow: vi.fn() }));

const run = vi.mocked(runNightlyNow);

beforeEach(() => {
  run.mockReset();
});

const call = (authorization?: string) =>
  GET(new NextRequest("https://members.test/api/cron/nightly", { headers: authorization ? { authorization } : {} }));

describe("hasBearer", () => {
  it("accepts only the exact secret", () => {
    expect(hasBearer(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(hasBearer(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(hasBearer(SECRET, SECRET)).toBe(false);
    expect(hasBearer(null, SECRET)).toBe(false);
    expect(hasBearer("Bearer ", undefined)).toBe(false);
  });
});

describe("GET /api/cron/nightly", () => {
  it("refuses callers without the cron secret and runs nothing", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("runs the job and reports a GIS failure as a bad gateway", async () => {
    run.mockResolvedValueOnce({ ok: true } as Awaited<ReturnType<typeof runNightlyNow>>);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(200);
    run.mockResolvedValueOnce({ ok: false } as Awaited<ReturnType<typeof runNightlyNow>>);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(502);
  });
});
