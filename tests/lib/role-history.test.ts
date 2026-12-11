import { describe, expect, it } from "vitest";

import { groupByTerm } from "@/components/app/RoleHistory";
import type { RolePosition } from "@/lib/data/profile";

const role = (id: number, startsOn: string | null): RolePosition => ({
  id,
  title: "Team Member",
  function: null,
  office: { name: "LAU", kind: "LC" },
  startsOn: startsOn ? new Date(startsOn) : null,
  endsOn: null,
  current: false,
});

describe("groupByTerm", () => {
  it("groups roles by term, newest term first, undated last", () => {
    const groups = groupByTerm([role(1, "2024-09-01"), role(2, null), role(3, "2026-08-01"), role(4, "2027-02-01"), role(5, "1999-08-01")]);
    expect(groups.map(([term, roles]) => [term, roles.map((r) => r.id)])).toEqual([
      ["26.27", [3, 4]],
      ["24.25", [1]],
      ["99.00", [5]],
      ["Undated", [2]],
    ]);
  });
});
