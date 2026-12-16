export const TIME_ZONE = "Asia/Beirut";

type OfficeName = { name: string; kind: "MC" | "LC" };

export function officeLabel(office: OfficeName): string {
  if (office.kind === "MC") return "Member Committee";
  return /^aiesec\b/i.test(office.name) ? office.name : `AIESEC in ${office.name}`;
}

// Visitors don't know AIESEC terms, so public pages call the MC the national board.
export function publicOfficeLabel(office: OfficeName): string {
  return office.kind === "MC" ? "AIESEC in Lebanon national board" : officeLabel(office);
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

// The calendar day in Beirut, as midnight UTC, to compare with date-only columns.
export function beirutDay(date: Date): Date {
  return new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date)}T00:00:00Z`);
}

const local = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { ...options, timeZone: TIME_ZONE }).format(date);
// The Beirut date as YYYY-MM-DD and the clock as HH:MM, as forms show them.
export const beirutDate = (date: Date) => local(date, { year: "numeric", month: "2-digit", day: "2-digit" });
export const beirutClock = (date: Date) => local(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function dayMonth(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TIME_ZONE }).format(date);
}

// Date-only columns are stored as midnight UTC.
export function dayMonthUtc(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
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

// Only when the role doesn't simply run for its term (from July or August to the next June, July or August).
export function roleDates(startsOn: Date | null, endsOn: Date | null): string | null {
  if (startsOn && endsOn) {
    const wholeTerm =
      [6, 7].includes(startsOn.getUTCMonth()) && endsOn.getUTCFullYear() === startsOn.getUTCFullYear() + 1 && [5, 6, 7].includes(endsOn.getUTCMonth());
    return wholeTerm ? null : `${monthYear(startsOn)} to ${monthYear(endsOn)}`;
  }
  if (startsOn) return `Since ${monthYear(startsOn)}`;
  return endsOn ? `Until ${monthYear(endsOn)}` : null;
}

const FUNCTION_CODE = /^([A-Za-z&]{2,6})\s+-\s+/;

// EXPA puts a code before some functions, as in "IM - Information Management".
export function functionName(fn: string): string {
  return fn.replace(FUNCTION_CODE, "").trim() || fn;
}

// "LCVP Marketing" and "MCM IM" already say which team.
export function titleNamesTeam(title: string, fn: string): boolean {
  const code = FUNCTION_CODE.exec(fn)?.[1].toLowerCase();
  const lower = title.toLowerCase();
  return lower.includes(functionName(fn).toLowerCase()) || (code !== undefined && lower.split(/\s+/).includes(code));
}

// A date of birth is a calendar date, so it is read in UTC.
export function birthdayWithAge(birthday: Date, today: Date): string {
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(birthday);
  const hadBirthday =
    today.getUTCMonth() > birthday.getUTCMonth() || (today.getUTCMonth() === birthday.getUTCMonth() && today.getUTCDate() >= birthday.getUTCDate());
  return `${date} (${today.getUTCFullYear() - birthday.getUTCFullYear() - (hadBirthday ? 0 : 1)})`;
}

// Event days in Beirut: "5 Mar 2027", "5 to 7 Mar 2027" or "30 Mar to 2 Apr 2027".
export function dayRange(start: Date, end: Date): string {
  const f = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: TIME_ZONE }).format(d);
  const full = (d: Date) => f(d, { day: "numeric", month: "short", year: "numeric" });
  if (full(start) === full(end)) return full(start);
  if (f(start, { month: "short", year: "numeric" }) === f(end, { month: "short", year: "numeric" })) return `${f(start, { day: "numeric" })} to ${full(end)}`;
  return f(start, { year: "numeric" }) === f(end, { year: "numeric" }) ? `${f(start, { day: "numeric", month: "short" })} to ${full(end)}` : `${full(start)} to ${full(end)}`;
}
