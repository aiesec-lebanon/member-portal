export type BadgeFacts = {
  welcomed: boolean;
  meetings: number;
  hours: number;
  // Events taken part in, and those organised or facilitated.
  events: number;
  led: number;
  recognised: number;
  buddied: boolean;
  interviews: number;
  handover: boolean;
  terms: number;
};

export type Badge = { key: string; label: string; detail: string };

const HOURS = [100, 50, 10];

const termYear = (date: Date) => (date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1);

// Terms run July to June; a role counts for every term it covered up to now.
export function termsServed(roles: { startsOn: Date; endsOn: Date | null }[], now: Date): number {
  const years = new Set<number>();
  for (const r of roles) {
    if (r.startsOn > now) continue;
    const last = termYear(r.endsOn && r.endsOn < now ? r.endsOn : now);
    for (let y = termYear(r.startsOn); y <= last; y++) years.add(y);
  }
  return years.size;
}

// Earned from what the portal already holds; only the highest step of a ladder shows.
export function badgesFor(f: BadgeFacts): Badge[] {
  const badges: Badge[] = [];
  if (f.welcomed) badges.push({ key: "welcome", label: "Welcome aboard", detail: "Finished the first-weeks checklist" });
  if (f.meetings >= 10) badges.push({ key: "meetings", label: "10 meetings", detail: `Came to ${f.meetings} meetings` });
  else if (f.meetings >= 1) badges.push({ key: "meetings", label: "First meeting", detail: "Came to a first meeting" });
  const step = HOURS.find((h) => f.hours >= h);
  if (step) badges.push({ key: "hours", label: `${step} hours`, detail: "Volunteer hours, meetings included" });
  if (f.events >= 5) badges.push({ key: "events", label: "5 events", detail: `Took part in ${f.events} events` });
  else if (f.events >= 1) badges.push({ key: "events", label: "First event", detail: "Took part in a first event" });
  if (f.led >= 1) badges.push({ key: "organiser", label: "Event organiser", detail: f.led === 1 ? "Organised or facilitated an event" : `Organised or facilitated ${f.led} events` });
  if (f.recognised >= 3) badges.push({ key: "recognised", label: "Recognised", detail: `Recognised ${f.recognised} times` });
  if (f.buddied) badges.push({ key: "buddy", label: "Buddy", detail: "Welcomed a newcomer as their buddy" });
  if (f.interviews >= 5) badges.push({ key: "interviewer", label: "Interviewer", detail: `${f.interviews} interviews` });
  if (f.handover) badges.push({ key: "handover", label: "Handover written", detail: "Left notes for the next person in a role" });
  if (f.terms >= 2) badges.push({ key: "terms", label: `${f.terms} terms`, detail: `Held roles in ${f.terms} AIESEC terms` });
  return badges;
}
