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

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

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

// One meeting as a calendar file, for "Add to calendar".
export function meetingIcs(m: IcsMeeting, now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AIESEC in Lebanon//Member portal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${m.id}@members.aieseclb.org`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(m.startsAt)}`,
    `DTEND:${stamp(m.endsAt)}`,
    `SUMMARY:${escape(m.title)}`,
    ...(m.place ? [`LOCATION:${escape(m.place)}`] : m.link ? [`LOCATION:${escape(m.link)}`] : []),
    ...(m.link ? [`URL:${m.link}`] : []),
    ...(m.agenda ? [`DESCRIPTION:${escape(m.agenda)}`] : []),
    `STATUS:${m.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
