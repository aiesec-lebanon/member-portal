import { ADMIN_TOURS } from "./admin";
import { CORE_TOURS } from "./core";
import { ENGAGEMENT_TOURS } from "./engagement";
import { MEETING_TOURS } from "./meetings";
import { PEOPLE_TOURS } from "./people";
import { RECRUITMENT_TOURS } from "./recruitment";

// A step without a target is a card in the middle of the screen. Steps whose target isn't on the page are left out.
export type TourStep = { target?: string; title: string; body: string };
// path is the page's route, with [segment] for a changing part; it is also the key stored once the tour is seen.
export type Tour = { path: string; steps: TourStep[] };

export const TOURS: Tour[] = [...CORE_TOURS, ...PEOPLE_TOURS, ...MEETING_TOURS, ...ENGAGEMENT_TOURS, ...RECRUITMENT_TOURS, ...ADMIN_TOURS];

const segments = (path: string) => path.split("/").filter(Boolean);

// The tour whose route fits, preferring fixed parts: /app/events/new over /app/events/[id].
export function tourFor(pathname: string): Tour | undefined {
  const parts = segments(pathname);
  let best: Tour | undefined;
  let bestFixed = -1;
  for (const tour of TOURS) {
    const route = segments(tour.path);
    if (route.length !== parts.length) continue;
    let fixed = 0;
    const fits = route.every((part, i) => {
      if (part.startsWith("[")) return true;
      fixed++;
      return part === parts[i];
    });
    if (fits && fixed > bestFixed) {
      best = tour;
      bestFixed = fixed;
    }
  }
  return best;
}

export const isTour = (path: string) => TOURS.some((t) => t.path === path);
