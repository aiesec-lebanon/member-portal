import { beirutClock, beirutDate } from "@/lib/format";

import type { MeetingValues } from "./MeetingForm";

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
