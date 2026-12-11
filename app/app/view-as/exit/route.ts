import { NextResponse } from "next/server";

import { getActor } from "@/lib/auth/server";
import { stopViewAs } from "@/lib/auth/view-as";

// A plain form post, so it still works while Server Actions are read-only.
export async function POST(request: Request) {
  const actor = await getActor();
  await stopViewAs(actor?.personId ?? null);
  return NextResponse.redirect(new URL(actor ? "/app/admin/view-as" : "/signin", request.url), 303);
}
