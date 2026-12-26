import { requireActor } from "@/lib/auth/server";
import { exportMyData } from "@/lib/data/privacy";

export async function GET() {
  const actor = await requireActor();
  const data = await exportMyData(actor);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="aiesec-in-lebanon-my-data-${data.generatedAt.slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
