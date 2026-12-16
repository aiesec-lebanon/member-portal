import { getActor } from "@/lib/auth/server";
import { eventForCalendar } from "@/lib/data/events";
import { meetingIcs } from "@/lib/meetings/ics";

// The event as a calendar file, for the people who can open it.
export async function GET(_: Request, ctx: RouteContext<"/app/events/[id]/ics">) {
  const actor = await getActor();
  const { id } = await ctx.params;
  const event = actor && /^[0-9a-f-]{36}$/i.test(id) ? await eventForCalendar(actor, id) : null;
  if (!event) return new Response("Not found", { status: 404 });
  return new Response(meetingIcs(event, new Date()), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="event-${event.startsAt.toISOString().slice(0, 10)}.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
