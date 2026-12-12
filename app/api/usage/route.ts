import { type NextRequest } from "next/server";

import { getActor } from "@/lib/auth/server";
import { recordUsage } from "@/lib/data/usage";
import { featureOf } from "@/lib/platform/features";

const done = () => new Response(null, { status: 204 });

// The app layout sends the path of each page opened. Only signed-in people, not while viewing as someone else.
export async function POST(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 512) return new Response(null, { status: 413 });
  const actor = await getActor();
  if (!actor || actor.viewing) return done();
  const feature = featureOf((await request.text()).slice(0, 512));
  if (feature) await recordUsage(actor.personId, feature);
  return done();
}
