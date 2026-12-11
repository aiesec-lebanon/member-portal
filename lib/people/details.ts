import { z } from "zod";

import { optional, tooLong } from "@/lib/forms";

// Fields EXPA can fill. The emergency contact is always the member's own entry.
export const EXPA_FIELDS = ["phone", "email", "birthday", "university", "fieldOfStudy", "graduationYear"] as const;
export type ExpaField = (typeof EXPA_FIELDS)[number];

export type University = { id: string; title: string; note: string };

export type DetailsValues = {
  phone: string | null;
  email: string | null;
  birthday: Date | null;
  universityId: string | null;
  universityOther: string | null;
  fieldOfStudy: string | null;
  graduationYear: number | null;
};

export type EmergencyContact = { emergencyName: string | null; emergencyRelation: string | null; emergencyPhone: string | null };

export type DetailsInput = DetailsValues & EmergencyContact;

// What GIS returns for the signed-in member, before any checks.
export type ExpaDetails = {
  phone: string | null;
  countryCode: string | null;
  contactEmail: string | null;
  email: string | null;
  dob: string | null;
  academics: { organisationName: string | null; title: string | null; backgrounds: string[]; startDate: string | null; endDate: string | null }[];
};

export const OTHER_UNIVERSITY = "other";
const LEBANON = "961";
const E164 = /^[1-9]\d{7,14}$/;
const norm = (value: string | null | undefined) => (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

// Lebanese numbers are often typed without +961: "03 123 456", "71 234 567", "3123456".
export function normalisePhone(raw: string | null | undefined, countryCode?: string | null): string | null {
  const typed = (raw ?? "").trim();
  if (!typed || !/^\+?[\d\s().-]+$/.test(typed)) return null;
  let digits = typed.replace(/\D/g, "");
  if (typed.startsWith("+")) return E164.test(digits) ? `+${digits}` : null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  else {
    const code = (countryCode ?? "").replace(/\D/g, "");
    const lebanese = !code || code === LEBANON || norm(countryCode) === "lb";
    if (!lebanese) digits = code + digits.replace(/^0/, "");
    else if (/^0\d{7}$/.test(digits)) digits = LEBANON + digits.slice(1);
    else if (/^[78]\d{7}$/.test(digits) || /^[1-9]\d{6}$/.test(digits)) digits = LEBANON + digits;
  }
  return E164.test(digits) ? `+${digits}` : null;
}

// "+9613123456" reads "+961 3 123 456"; mobile prefixes such as 71 keep two digits.
export function displayPhone(e164: string): string {
  const local = e164.startsWith(`+${LEBANON}`) ? e164.slice(4) : null;
  if (!local) return e164;
  const area = /^(7\d|8\d)/.test(local) && local.length === 8 ? local.slice(0, 2) : local.slice(0, 1);
  const rest = local.slice(area.length);
  return `+${LEBANON} ${area} ${rest.slice(0, 3)} ${rest.slice(3)}`.trim();
}

function realDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

const withinACentury = (date: Date, today: Date) => date.getUTCFullYear() > today.getUTCFullYear() - 100;
const plausibleBirthday = (date: Date, today: Date) => date <= today && withinACentury(date, today);
const validYear = (year: number) => Number.isInteger(year) && year >= 1950 && year <= 2100;
const isEmail = (value: string) => z.email().safeParse(value).success;

export function matchUniversity(name: string | null, universities: University[]): Pick<DetailsValues, "universityId" | "universityOther"> {
  const wanted = norm(name);
  if (!wanted) return { universityId: null, universityOther: null };
  const found = universities.find((u) => [u.title, u.note, `${u.title} (${u.note})`].some((n) => norm(n) && norm(n) === wanted));
  return found ? { universityId: found.id, universityOther: null } : { universityId: null, universityOther: name!.trim().slice(0, 120) };
}

// Odd or missing EXPA values become empty fields rather than guesses.
export function fromExpa(expa: ExpaDetails, universities: University[], today = new Date()): DetailsValues {
  const email = [expa.contactEmail, expa.email].map((e) => e?.trim() ?? "").find((e) => e && e.length <= 200 && isEmail(e)) ?? null;
  const birthday = expa.dob ? realDate(expa.dob) : null;
  const endOf = (a: ExpaDetails["academics"][number]) => (a.endDate ? (realDate(a.endDate)?.getTime() ?? 0) : Number.POSITIVE_INFINITY);
  const startOf = (a: ExpaDetails["academics"][number]) => (a.startDate ? (realDate(a.startDate)?.getTime() ?? 0) : 0);
  const latest = [...expa.academics].sort((a, b) => endOf(b) - endOf(a) || startOf(b) - startOf(a))[0];
  const field = latest ? (latest.backgrounds.filter((b) => b.trim()).join(", ") || latest.title?.trim() || null) : null;
  const year = latest?.endDate ? realDate(latest.endDate)?.getUTCFullYear() : undefined;
  return {
    phone: normalisePhone(expa.phone, expa.countryCode),
    email,
    birthday: birthday && plausibleBirthday(birthday, today) ? birthday : null,
    ...matchUniversity(latest?.organisationName ?? null, universities),
    fieldOfStudy: field ? field.slice(0, 100) : null,
    graduationYear: year !== undefined && validYear(year) ? year : null,
  };
}

const COLUMNS: Record<ExpaField, (keyof DetailsValues)[]> = {
  phone: ["phone"],
  email: ["email"],
  birthday: ["birthday"],
  university: ["universityId", "universityOther"],
  fieldOfStudy: ["fieldOfStudy"],
  graduationYear: ["graduationYear"],
};

const same = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : typeof a === "string" && typeof b === "string" ? norm(a) === norm(b) : a === b;
const isEmpty = (values: DetailsValues, field: ExpaField) => COLUMNS[field].every((c) => values[c] === null);

// The columns sign-in may overwrite: every EXPA field the member hasn't set here, empty ones included.
export function expaUpdate(expa: DetailsValues, memberFields: readonly string[]): Partial<DetailsValues> {
  const update: Partial<DetailsValues> = {};
  for (const field of EXPA_FIELDS.filter((f) => !memberFields.includes(f))) {
    for (const column of COLUMNS[field]) Object.assign(update, { [column]: expa[column] });
  }
  return update;
}

// A field becomes the member's when they save a value that differs from what EXPA gave; emptying it hands it back to EXPA.
export function memberFieldsAfterSave(stored: DetailsValues | null, memberFields: readonly string[], saved: DetailsValues): ExpaField[] {
  return EXPA_FIELDS.filter((field) => {
    if (isEmpty(saved, field)) return false;
    if (memberFields.includes(field)) return true;
    return !stored || COLUMNS[field].some((c) => !same(stored[c], saved[c]));
  });
}

export function fieldSource(values: DetailsValues | null, memberFields: readonly string[], field: ExpaField): "expa" | "member" | null {
  if (!values || isEmpty(values, field)) return null;
  return memberFields.includes(field) ? "member" : "expa";
}

const PHONE_HINT = "Use a number such as 71 234 567, or one with its country code.";

function phone(message: string) {
  return optional(
    z
      .string()
      .max(30, PHONE_HINT)
      .transform((value, ctx) => normalisePhone(value) ?? (ctx.addIssue({ code: "custom", message }), z.NEVER)),
  );
}

const text = (max: number) => optional(z.string().trim().max(max, tooLong(max)));

// Every field is optional; only the format of what is typed is checked.
export function detailsSchema(universities: University[], today = new Date()): z.ZodType<DetailsInput> {
  const ids = new Set(universities.map((u) => u.id));
  return z
    .object({
      phone: phone(PHONE_HINT),
      email: optional(z.string().trim().max(200, tooLong(200)).pipe(z.email("Use an email such as name@example.com."))),
      birthday: optional(
        z.iso
          .date("Use a full date.")
          .transform((d, ctx) => realDate(d) ?? (ctx.addIssue({ code: "custom", message: "Use a full date." }), z.NEVER))
          .refine((d) => d <= today, "Use a date in the past.")
          .refine((d) => withinACentury(d, today), "Check the year."),
      ),
      university: optional(z.string().refine((v) => v === OTHER_UNIVERSITY || ids.has(v), "Pick your university from the list, or Other.")),
      universityOther: text(120),
      fieldOfStudy: text(100),
      graduationYear: optional(z.coerce.number().refine(validYear, "Pick a year from the list.")),
      emergencyName: text(100),
      emergencyRelation: text(40),
      emergencyPhone: phone("Use a number such as 03 123 456, or one with its country code."),
    })
    .superRefine(
      (v, ctx) => {
        if (v.university === OTHER_UNIVERSITY && !v.universityOther) {
          ctx.addIssue({ code: "custom", path: ["universityOther"], message: "Type your university's name." });
        }
        if (v.emergencyName && !v.emergencyPhone) ctx.addIssue({ code: "custom", path: ["emergencyPhone"], message: "Add their phone number too." });
        if (v.emergencyPhone && !v.emergencyName) ctx.addIssue({ code: "custom", path: ["emergencyName"], message: "Add their name too." });
      },
      // Run even when a field failed, so every problem shows at once.
      { when: () => true },
    )
    .transform(({ university, universityOther, ...v }) => ({
      ...v,
      universityId: university && university !== OTHER_UNIVERSITY ? university : null,
      universityOther: university === OTHER_UNIVERSITY ? universityOther : null,
      emergencyRelation: v.emergencyName ? v.emergencyRelation : null,
    }));
}
