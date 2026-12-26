import { BriefcaseBusiness } from "lucide-react";

import type { RolePosition } from "@/lib/data/profile";
import { functionName, officeLabel, roleDates, termOf, titleNamesTeam } from "@/lib/format";
import { cn } from "@/lib/utils";

const UNDATED = "Undated";

// Newest term first; positions without a start date go last.
export function groupByTerm(positions: RolePosition[]): [string, RolePosition[]][] {
  const terms = new Map<string, RolePosition[]>();
  for (const p of positions) {
    const term = p.startsOn ? termOf(p.startsOn) : UNDATED;
    terms.set(term, [...(terms.get(term) ?? []), p]);
  }
  const latest = (roles: RolePosition[]) => Math.max(...roles.map((r) => r.startsOn?.getTime() ?? Number.NEGATIVE_INFINITY));
  return [...terms.entries()].sort(([, a], [, b]) => latest(b) - latest(a));
}

function roleLine(p: RolePosition): string {
  const team = p.function && !titleNamesTeam(p.title, p.function) ? functionName(p.function) : null;
  return [team, officeLabel(p.office), roleDates(p.startsOn, p.endsOn)].filter(Boolean).join(", ");
}

export function RoleHistory({ positions }: { positions: RolePosition[] }) {
  return (
    <ol className="terms">
      {groupByTerm(positions).map(([term, roles]) => {
        const current = roles.some((r) => r.current);
        return (
          <li key={term} className={cn("term", current && "current")}>
            <div className="yr">
              {term}
              {current && <small>Current</small>}
            </div>
            <ul className="roles">
              {roles.map((p) => (
                <li key={p.id} className={cn("role", p.current && "now")}>
                  <span className="lvl">
                    <BriefcaseBusiness className="ic" aria-hidden />
                  </span>
                  <div>
                    <strong>{p.title}</strong>
                    <p>{roleLine(p)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
