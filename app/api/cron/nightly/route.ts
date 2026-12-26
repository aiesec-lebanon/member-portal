import { type NextRequest, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { runNightlyNow } from "@/lib/jobs/server";
import { hasBearer } from "@/lib/security/bearer";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!hasBearer(request.headers.get("authorization"), env().CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runNightlyNow();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
