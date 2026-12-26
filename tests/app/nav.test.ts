import { describe, expect, it } from "vitest";

import { type NavItem, phoneTabs } from "@/app/app/nav";

const item = (href: string): NavItem => ({ href, label: href, icon: null });
const hrefs = (items: NavItem[]) => items.map((i) => i.href);

describe("phoneTabs", () => {
  it("keeps up to five tabs as they are", () => {
    const main = ["/app", "/app/people", "/app/meetings", "/app/hours", "/app/handover"].map(item);
    expect(phoneTabs(main)).toEqual({ tabs: main, more: [] });
  });

  it("keeps Home, People, Meetings and Hours in order and puts the rest under More", () => {
    const main = ["/app", "/app/people", "/app/benefits", "/app/recruitment", "/app/onboarding", "/app/meetings", "/app/hours", "/app/handover"].map(item);
    const { tabs, more } = phoneTabs(main);
    expect(hrefs(tabs)).toEqual(["/app", "/app/people", "/app/meetings", "/app/hours"]);
    expect(hrefs(more)).toEqual(["/app/benefits", "/app/recruitment", "/app/onboarding", "/app/handover"]);
  });

  it("fills the fourth tab in menu order when someone has no directory", () => {
    const main = ["/app", "/app/benefits", "/app/recruitment", "/app/meetings", "/app/hours", "/app/handover"].map(item);
    expect(hrefs(phoneTabs(main).tabs)).toEqual(["/app", "/app/benefits", "/app/meetings", "/app/hours"]);
  });
});
