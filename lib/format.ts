const TIME_ZONE = "Asia/Beirut";

export function officeLabel(office: { name: string; kind: "MC" | "LC" }): string {
  if (/^aiesec\b/i.test(office.name)) return office.name;
  return office.kind === "MC" ? "AIESEC in Lebanon" : `AIESEC in ${office.name}`;
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

// AIESEC in Lebanon terms run July to June and are named by their two years, e.g. "26.27".
export function termOf(date: Date): string {
  const start = date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
  const yy = (year: number) => String(year % 100).padStart(2, "0");
  return `${yy(start)}.${yy(start + 1)}`;
}

export function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(now));
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function longDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(date);
}

export function shortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE }).format(date);
}

export function shortDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE }).format(date);
}

export function dateAndTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: TIME_ZONE }).format(date);
}

export function dayTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }).format(date);
}

export function monthYear(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function dateRange(startsOn: Date | null, endsOn: Date | null): string {
  if (startsOn && endsOn) return `${monthYear(startsOn)} to ${monthYear(endsOn)}`;
  if (startsOn) return `Since ${monthYear(startsOn)}`;
  return endsOn ? `Until ${monthYear(endsOn)}` : "Dates not set in EXPA";
}
