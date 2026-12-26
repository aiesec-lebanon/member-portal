import { beirutClock, beirutDate, TIME_ZONE } from "@/lib/format";

import type { EventValues } from "./EventForm";

const part = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: TIME_ZONE }).format(date);
const time = (date: Date) => part(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const dayNumber = (date: Date) => part(date, { day: "numeric" });
export const monthShort = (date: Date) => part(date, { month: "short" });

// One day shows its hours; several days show the first and last.
export function when(start: Date, end: Date, weekday: "short" | "long" = "short"): string {
  const day = (d: Date) => part(d, { weekday, day: "numeric", month: weekday === "long" ? "long" : "short" });
  return beirutDate(start) === beirutDate(end) ? `${day(start)}, ${time(start)} to ${time(end)}` : `${day(start)}, ${time(start)} to ${day(end)}, ${time(end)}`;
}

type Saved = { title: string; kind: string; officeId: number; startsAt: Date; endsAt: Date; place: string | null; link: string | null; about: string | null };

// A saved event as the form shows it, in Beirut time.
export function formValues(e: Saved): EventValues {
  const sameDay = beirutDate(e.startsAt) === beirutDate(e.endsAt);
  return {
    title: e.title,
    kind: e.kind,
    officeId: String(e.officeId),
    date: beirutDate(e.startsAt),
    from: beirutClock(e.startsAt),
    endDate: sameDay ? "" : beirutDate(e.endsAt),
    to: beirutClock(e.endsAt),
    place: e.place ?? "",
    link: e.link ?? "",
    about: e.about ?? "",
  };
}
