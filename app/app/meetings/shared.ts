import { TIME_ZONE } from "@/lib/format";

import type { MeetingValues } from "./MeetingForm";

const local = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { ...options, timeZone: TIME_ZONE }).format(date);
export const beirutDate = (date: Date) => local(date, { year: "numeric", month: "2-digit", day: "2-digit" });
export const beirutClock = (date: Date) => local(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

type Saved = {
  title: string;
  kind: string;
  startsAt: Date;
  endsAt: Date;
  place: string | null;
  link: string | null;
  audience: string;
  team: string | null;
  agenda: string | null;
};

// A saved meeting as the form shows it, in Beirut time.
export function formValues(m: Saved): MeetingValues {
  return {
    title: m.title,
    kind: m.kind,
    date: beirutDate(m.startsAt),
    from: beirutClock(m.startsAt),
    to: beirutClock(m.endsAt),
    place: m.place ?? "",
    link: m.link ?? "",
    audience: m.audience,
    team: m.team ?? "",
    agenda: m.agenda ?? "",
  };
}
