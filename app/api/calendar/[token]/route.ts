import { calendarFeed } from "@/lib/data/calendar";

// A member's private calendar link, read by their calendar app without signing in.
export async function GET(_: Request, ctx: RouteContext<"/api/calendar/[token]">) {
  const { token } = await ctx.params;
  const ics = await calendarFeed(token);
  if (ics === null) return new Response("Not found", { status: 404 });
  return new Response(ics, {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex" },
  });
}
