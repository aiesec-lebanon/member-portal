import { describe, expect, it, vi } from "vitest";

import { PAGE_TEXT } from "@/lib/content/text";
import { getPublicContent } from "@/lib/data/content";
import { log } from "@/lib/log";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/db", () => ({
  db: () => {
    throw new Error("database paused");
  },
}));

describe("getPublicContent", () => {
  it("falls back to the default page text when the database is down", async () => {
    const logged = vi.spyOn(log, "error").mockImplementation(() => {});
    const content = await getPublicContent();
    expect(content.text["home.heroTitle"]).toBe(PAGE_TEXT["home.heroTitle"].value);
    expect(content.sections.FAQ).toEqual([]);
    expect(content.quotes).toEqual([]);
    expect(logged).toHaveBeenCalledWith("content.unavailable", expect.anything());
  });
});
