import { platformHealth } from "@/lib/data/health";
import { overall } from "@/lib/platform/health";

// For uptime monitors: 503 only when the portal can't serve pages, that is when its database is down.
export async function GET() {
  const health = await platformHealth();
  return Response.json(
    { status: overall(health), checkedAt: health.checkedAt, checks: { database: health.database, signIn: health.signIn, memberUpdates: health.updates } },
    { status: health.database === "down" ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function HEAD() {
  const response = await GET();
  return new Response(null, { status: response.status, headers: response.headers });
}
