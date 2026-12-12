import { notFound } from "next/navigation";
import { z } from "zod";

import { can } from "@/lib/access/policy";
import { requireActor } from "@/lib/auth/server";
import { bugImage } from "@/lib/data/bugs";

export async function GET(_: Request, ctx: RouteContext<"/app/admin/bugs/[id]/image">) {
  const actor = await requireActor({ admin: true });
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success || !can(actor, { action: "platform.manage" })) notFound();
  const image = await bugImage(actor, id.data);
  if (!image) notFound();
  return new Response(image.bytes, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Disposition": 'inline; filename="screenshot.webp"',
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
