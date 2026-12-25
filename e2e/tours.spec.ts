import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

// Tours stay away from automated browsers, so these tests let the page think a person is using it.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
});

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

const tourButton = (page: Page) => page.getByRole("button", { name: "Tour this page" }).locator("visible=true");

test("a page's tour starts the first time it opens, and the tour button replays it", async ({ page, request }) => {
  await signInAs(page, request, "member");
  const tour = page.getByRole("dialog");
  await expect(tour).toBeVisible();
  await expect(tour).toContainText(/^1 of \d+/);
  await expect(page.locator(".app")).toHaveAttribute("inert", "");
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(tour).toHaveCount(0);
  await expect(page.locator(".app")).not.toHaveAttribute("inert");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(tour).toHaveCount(0);

  await tourButton(page).click();
  await expect(tour).toContainText(/^1 of \d+/);
  await page.keyboard.press("Escape");
  await expect(tour).toHaveCount(0);
  await expect(tourButton(page)).toBeFocused();
});

test("arrow keys move through the steps, which highlight the page's parts", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await page.getByRole("dialog").getByRole("button", { name: "Skip tour" }).click();
  await page.goto("/app/hours");
  const tour = page.getByRole("dialog");
  await expect(tour).toContainText("Your hours");
  await page.keyboard.press("ArrowRight");
  await expect(tour).toContainText(/^2 of/);
  await expect(tour.getByRole("heading")).toHaveText("This term");
  await page.keyboard.press("ArrowLeft");
  await expect(tour).toContainText(/^1 of/);
  await tour.getByRole("button", { name: "Next" }).click();
  await tour.getByRole("button", { name: "Back" }).click();
  await expect(tour.getByRole("heading")).toHaveText("Your hours");
});

for (const view of [
  { name: "light", colorScheme: "light", viewport: { width: 1440, height: 900 }, who: "newcomer" },
  { name: "dark", colorScheme: "dark", viewport: { width: 1440, height: 900 }, who: "mxp" },
  { name: "phone", colorScheme: "light", viewport: { width: 390, height: 844 }, who: "mcvp" },
] as const) {
  // Each view signs in as someone new, since a tour starts on its own only once.
  test(`an open tour is accessible (${view.name})`, async ({ page, request }) => {
    await page.setViewportSize(view.viewport);
    await page.emulateMedia({ colorScheme: view.colorScheme });
    await signInAs(page, request, view.who);
    const tour = page.getByRole("dialog");
    await expect(tour).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(tour).toContainText(/^2 of/);
    await expect(tour).toBeInViewport({ ratio: 1 });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
