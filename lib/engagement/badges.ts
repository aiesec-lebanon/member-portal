export type BadgeFacts = {
  welcomed: boolean;
  meetings: number;
  hours: number;
  // Events taken part in, and those organised or facilitated.
  events: number;
  led: number;
  recognised: number;
  shoutOuts: number;
  buddies: number;
  interviews: number;
  pulses: number;
  goals: number;
  learning: number;
  reflections: number;
  checkIns: number;
  tasks: number;
  fixes: number;
  handover: boolean;
  terms: number;
};

export type Badge = { key: string; label: string; detail: string };
// The next step of a ladder: detail says how to earn it.
export type NextBadge = Badge & { have: number; need: number };

type Ladder = {
  key: string;
  count: (f: BadgeFacts) => number;
  // Top steps take a year or more, so nobody collects everything in a term.
  steps: number[];
  label: (step: number) => string;
  detail: (n: number) => string;
  how: string;
  // Shown as a next step before the person has started; others wait for a first one.
  open?: boolean;
};

const first = (one: string, many: (n: number) => string) => (step: number) => (step === 1 ? one : many(step));

const LADDERS: Ladder[] = [
  { key: "welcome", count: (f) => +f.welcomed, steps: [1], label: () => "Welcome aboard", detail: () => "Finished the first-weeks checklist", how: "Finish your first-weeks checklist" },
  {
    key: "meetings",
    count: (f) => f.meetings,
    steps: [1, 10, 25, 50, 100],
    label: first("First meeting", (n) => `${n} meetings`),
    detail: (n) => (n === 1 ? "Came to a first meeting" : `Came to ${n} meetings`),
    how: "Come to meetings",
    open: true,
  },
  {
    key: "hours",
    count: (f) => f.hours,
    steps: [10, 50, 100, 250, 500],
    label: (n) => `${n} hours`,
    detail: () => "Volunteer hours, meetings included",
    how: "Log your hours or come to meetings",
    open: true,
  },
  {
    key: "events",
    count: (f) => f.events,
    steps: [1, 5, 15, 30],
    label: first("First event", (n) => `${n} events`),
    detail: (n) => (n === 1 ? "Took part in a first event" : `Took part in ${n} events`),
    how: "Take part in events",
    open: true,
  },
  {
    key: "organiser",
    count: (f) => f.led,
    steps: [1, 3, 10],
    label: first("Event organiser", (n) => `${n} events organised`),
    detail: (n) => (n === 1 ? "Organised or facilitated an event" : `Organised or facilitated ${n} events`),
    how: "Organise or facilitate an event",
  },
  {
    key: "shoutouts",
    count: (f) => f.shoutOuts,
    steps: [1, 10, 30],
    label: first("First shout-out", (n) => `${n} shout-outs`),
    detail: (n) => (n === 1 ? "Recognised a teammate" : `Recognised teammates ${n} times`),
    how: "Recognise a teammate",
    open: true,
  },
  {
    key: "recognised",
    count: (f) => f.recognised,
    steps: [3, 10, 25],
    label: (n) => `Recognised ${n} times`,
    detail: (n) => `Teammates recognised them ${n} times`,
    how: "Get recognised by your teammates",
  },
  {
    key: "buddy",
    count: (f) => f.buddies,
    steps: [1, 3, 6],
    label: first("Buddy", (n) => `Buddy to ${n} newcomers`),
    detail: (n) => (n === 1 ? "Welcomed a newcomer as their buddy" : `Welcomed ${n} newcomers as their buddy`),
    how: "Be a newcomer's buddy",
  },
  {
    key: "pulses",
    count: (f) => f.pulses,
    steps: [1, 10, 25],
    label: first("First pulse", (n) => `${n} pulses`),
    detail: (n) => (n === 1 ? "Answered a team pulse" : `Answered ${n} team pulses`),
    how: "Answer your team's pulses",
    open: true,
  },
  {
    key: "goals",
    count: (f) => f.goals,
    steps: [1, 5, 15],
    label: first("First goal reached", (n) => `${n} goals reached`),
    detail: (n) => (n === 1 ? "Reached a goal they set" : `Reached ${n} goals they set`),
    how: "Reach a goal you set in Growth",
    open: true,
  },
  {
    key: "learning",
    count: (f) => f.learning,
    steps: [1, 5, 15],
    label: first("First session", (n) => `${n} sessions`),
    detail: (n) => (n === 1 ? "Added a training, course or conference" : `Added ${n} trainings, courses or conferences`),
    how: "Add trainings, courses and conferences in Growth",
    open: true,
  },
  {
    key: "reflection",
    count: (f) => f.reflections,
    steps: [1, 4, 8],
    label: first("First self-review", (n) => `${n} self-reviews`),
    detail: (n) => (n === 1 ? "Wrote their part of a review" : `Wrote their part of ${n} reviews`),
    how: "Write your part of a review",
    open: true,
  },
  { key: "interviewer", count: (f) => f.interviews, steps: [5, 20, 50], label: (n) => `${n} interviews`, detail: (n) => `Interviewed ${n} applicants`, how: "Interview applicants" },
  { key: "checkins", count: (f) => f.checkIns, steps: [10, 40, 100], label: (n) => `${n} check-ins`, detail: (n) => `Checked in with members ${n} times`, how: "Check in with members" },
  { key: "tasks", count: (f) => f.tasks, steps: [10, 50, 150], label: (n) => `${n} tasks done`, detail: (n) => `Finished ${n} ClickUp tasks`, how: "Finish your ClickUp tasks" },
  {
    key: "fixes",
    count: (f) => f.fixes,
    steps: [1, 5],
    label: first("First fix", (n) => `${n} fixes`),
    detail: (n) => (n === 1 ? "Reported a problem that got fixed" : `Reported ${n} problems that got fixed`),
    how: "Report problems you find in the portal",
    open: true,
  },
  { key: "handover", count: (f) => +f.handover, steps: [1], label: () => "Handover written", detail: () => "Left notes for the next person in a role", how: "Write handover notes for your role" },
  { key: "terms", count: (f) => f.terms, steps: [2, 3, 4, 5], label: (n) => `${n} terms`, detail: (n) => `Held roles in ${n} AIESEC terms`, how: "Hold a role in another term" },
];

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
  return LADDERS.flatMap((l) => {
    const n = l.count(f);
    const step = l.steps.findLast((s) => n >= s);
    return step ? [{ key: l.key, label: l.label(step), detail: l.detail(n) }] : [];
  });
}

// The next step of every ladder the person can climb now.
export function nextBadges(f: BadgeFacts): NextBadge[] {
  return LADDERS.flatMap((l) => {
    const n = l.count(f);
    const need = l.steps.find((s) => n < s);
    if (!need || (n === 0 && !l.open)) return [];
    return [{ key: l.key, label: l.label(need), detail: l.how, have: Math.floor(n), need }];
  });
}
