export type IcsMeeting = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  place: string | null;
  link: string | null;
  agenda: string | null;
  cancelled: boolean;
};

// Away days: the first and last day, inclusive, as dates at midnight UTC.
export type IcsAway = { id: string; title: string; startsOn: Date; endsOn: Date };

const UID = "members.aieseclb.org";
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// Lines longer than 75 bytes continue on the next line after a space (RFC 5545).
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let current = "";
  for (const char of line) {
    if (bytes.encode(current + char).length > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
    }
    current += char;
  }
  out.push(current);
  return out.join("\r\n ");
}

const meetingEvent = (m: IcsMeeting, now: Date) => [
  "BEGIN:VEVENT",
  `UID:${m.id}@${UID}`,
  `DTSTAMP:${stamp(now)}`,
  `DTSTART:${stamp(m.startsAt)}`,
  `DTEND:${stamp(m.endsAt)}`,
  `SUMMARY:${escape(m.title)}`,
  ...(m.place ? [`LOCATION:${escape(m.place)}`] : m.link ? [`LOCATION:${escape(m.link)}`] : []),
  ...(m.link ? [`URL:${m.link}`] : []),
  ...(m.agenda ? [`DESCRIPTION:${escape(m.agenda)}`] : []),
  `STATUS:${m.cancelled ? "CANCELLED" : "CONFIRMED"}`,
  "END:VEVENT",
];

const awayEvent = (a: IcsAway, now: Date) => [
  "BEGIN:VEVENT",
  `UID:away-${a.id}@${UID}`,
  `DTSTAMP:${stamp(now)}`,
  `DTSTART;VALUE=DATE:${day(a.startsOn)}`,
  `DTEND;VALUE=DATE:${day(new Date(a.endsOn.getTime() + 86_400_000))}`,
  `SUMMARY:${escape(a.title)}`,
  "TRANSP:TRANSPARENT",
  "END:VEVENT",
];

function calendar(head: string[], events: string[][]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AIESEC in Lebanon//Member portal//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...head, ...events.flat(), "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}

// One meeting as a calendar file, for "Add to calendar".
export const meetingIcs = (m: IcsMeeting, now: Date) => calendar([], [meetingEvent(m, now)]);

// A member's subscribed calendar. Apps that honour it check back every few hours.
export const feedIcs = (meetings: IcsMeeting[], away: IcsAway[], now: Date) =>
  calendar(
    ["X-WR-CALNAME:AIESEC in Lebanon", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"],
    [...meetings.map((m) => meetingEvent(m, now)), ...away.map((a) => awayEvent(a, now))],
  );
