import { getActor } from "@/lib/auth/server";
import { meetingForCalendar } from "@/lib/data/meetings";
import { meetingIcs } from "@/lib/meetings/ics";

// The meeting as a calendar file, for the people who can open it.
export async function GET(_: Request, ctx: RouteContext<"/app/meetings/[id]/ics">) {
  const actor = await getActor();
  const { id } = await ctx.params;
  const meeting = actor && /^[0-9a-f-]{36}$/i.test(id) ? await meetingForCalendar(actor, id) : null;
  if (!meeting) return new Response("Not found", { status: 404 });
  return new Response(meetingIcs(meeting, new Date()), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="meeting-${meeting.startsAt.toISOString().slice(0, 10)}.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
