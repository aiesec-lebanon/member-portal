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

// AIESEC names a term by its two years, e.g. "Term 26.27".
export function termLabel(startsOn: Date | null, endsOn: Date | null): string | null {
  if (!startsOn || !endsOn) return null;
  const yy = (d: Date) => String(d.getUTCFullYear() % 100).padStart(2, "0");
  return yy(startsOn) === yy(endsOn) ? null : `Term ${yy(startsOn)}.${yy(endsOn)}`;
}

export function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(now));
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

export function longDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(date);
}

export function monthYear(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function dateRange(startsOn: Date | null, endsOn: Date | null): string {
  if (startsOn && endsOn) return `${monthYear(startsOn)} to ${monthYear(endsOn)}`;
  if (startsOn) return `Since ${monthYear(startsOn)}`;
  return endsOn ? `Until ${monthYear(endsOn)}` : "Dates not set in EXPA";
}
