import { ImageResponse } from "next/og";

import { getActor } from "@/lib/auth/server";
import { myBadge } from "@/lib/data/badges";
import { BadgePost, POST_SIZE, postFileName } from "@/lib/engagement/badge-post";
import { postFonts } from "@/lib/engagement/post-fonts";

const fonts = await postFonts();

// Your own badge as a square post, made fresh each time and never stored.
export async function GET(request: Request, ctx: RouteContext<"/app/profile/badges/[key]/image">) {
  const actor = await getActor();
  const { key } = await ctx.params;
  const mine = actor && /^[a-z]{1,20}$/.test(key) ? await myBadge(actor, key) : null;
  if (!mine) return new Response("Not found", { status: 404 });
  const showName = new URL(request.url).searchParams.get("name") !== "0";
  return new ImageResponse(BadgePost({ badge: mine.badge, name: showName ? mine.name : null }), {
    width: POST_SIZE,
    height: POST_SIZE,
    fonts,
    headers: {
      "content-disposition": `inline; filename="${postFileName(mine.badge)}"`,
      "cache-control": "private, no-store",
    },
  });
}
