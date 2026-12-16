import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { application, deliver, signInAs, syncFromGis } from "./helpers";

const VIEWS = [
  { name: "light", colorScheme: "light", viewport: { width: 1440, height: 900 } },
  { name: "dark", colorScheme: "dark", viewport: { width: 1440, height: 900 } },
  { name: "phone", colorScheme: "light", viewport: { width: 390, height: 844 } },
] as const;

async function expectAccessible(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), `${path} failed`).toBeLessThan(500);
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const found = violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  expect(found).toEqual([]);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${path} scrolls sideways`).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
  await deliver(request, application("Maya Aoun", "maya@example.com"));
});

for (const view of VIEWS) {
  test.describe(view.name, () => {
    test.use({ colorScheme: view.colorScheme, viewport: view.viewport });
    // Each test checks several pages, and the dev server compiles each one on first visit.
    test.setTimeout(120_000);

    test("public pages", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Reject all" }).click();
      for (const path of ["/", "/apply", "/privacy", "/status", "/signin", "/signin?error=not_member", "/no-such-page"]) await expectAccessible(page, path);
    });

    test("apply form with errors", async ({ page }) => {
      await page.goto("/apply");
      await page.getByRole("button", { name: "Reject all" }).click();
      await page.getByRole("button", { name: "Send application" }).click();
      await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    });

    test("member pages", async ({ page, request }) => {
      await signInAs(page, request, "leader");
      for (const path of ["/app", "/app/people", "/app/people?view=list", "/app/people/42", "/app/profile", "/app/profile/details", "/app/privacy", "/app/privacy?confirm=erase", "/app/benefits"])
        await expectAccessible(page, path);
    });

    test("details form with errors, and the members' People page", async ({ page, request }) => {
      await signInAs(page, request, "member");
      await page.goto("/app/profile/details");
      await page.getByLabel("University", { exact: true }).selectOption("other");
      await page.getByRole("button", { name: "Save details" }).click();
      await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      for (const path of ["/app/people", "/app/profile"]) await expectAccessible(page, path);
    });

    test("admin pages", async ({ page, request }) => {
      await signInAs(page, request, "admin");
      for (const path of [
        "/app/admin/content",
        "/app/admin/content?tab=questions&edit=new",
        "/app/admin/content?tab=text",
        "/app/admin/privacy",
        "/app/admin/audit",
        "/app/benefits",
        "/app/benefits/new",
        "/app/admin/access",
        "/app/admin/view-as",
        "/app/admin/sync",
        "/app/admin/bugs",
        "/app/admin/usage",
        "/app/admin/usage?days=7",
        "/app/admin/clickup",
        "/app/bugs",
      ])
        await expectAccessible(page, path);
    });

    test("recruitment pages", async ({ page, request }) => {
      await signInAs(page, request, "mxp");
      for (const path of ["/app/recruitment", "/app/recruitment/interviews", "/app/recruitment/setup", "/app/recruitment/setup?tab=emails"]) await expectAccessible(page, path);
      await page.goto("/app/recruitment");
      const href = await page.getByRole("link", { name: /Maya Aoun/ }).first().getAttribute("href");
      await expectAccessible(page, href!);
    });

    test("a newcomer's and a leaver's pages", async ({ page, request }) => {
      for (const who of ["newcomer", "outgoing"] as const) {
        await page.context().clearCookies();
        await signInAs(page, request, who);
        await expectAccessible(page, "/app");
        const checklist = await page.getByRole("link", { name: "Open checklist" }).getAttribute("href");
        for (const path of [checklist!, "/app/handover"]) await expectAccessible(page, path);
      }
      await expectAccessible(page, "/app/profile/badges/terms");
    });

    test("onboarding pages", async ({ page, request }) => {
      // A newcomer's checklist opens when they first sign in.
      await signInAs(page, request, "newcomer");
      await page.context().clearCookies();
      await signInAs(page, request, "mxp");
      for (const path of ["/app/onboarding", "/app/onboarding?kind=leaving", "/app/onboarding?show=finished", "/app/onboarding/setup"]) await expectAccessible(page, path);
      await page.goto("/app/onboarding");
      const person = await page.getByRole("link", { name: /Nadia Haddad/ }).getAttribute("href");
      await expectAccessible(page, person!);
    });

    test("meetings, hours and away days", async ({ page, request }) => {
      await signInAs(page, request, "mxp");
      for (const path of ["/app/meetings", "/app/meetings?show=past", "/app/hours", "/app/hours/tasks", "/app/away", "/app/meetings/new"]) await expectAccessible(page, path);
      const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(Date.now() + 86_400_000);
      await page.getByLabel("Title", { exact: true }).fill(`Training, ${view.name}`);
      await page.getByLabel("Date", { exact: true }).fill(tomorrow);
      await page.getByLabel("Place", { exact: true }).fill("AUB, West Hall 203");
      await page.getByLabel("Repeat", { exact: true }).selectOption({ label: "Weekly" });
      await page.getByLabel("Meetings", { exact: true }).fill("2");
      await page.getByRole("button", { name: "Plan meeting" }).click();
      await page.waitForURL(/\/app\/meetings\/[0-9a-f-]{36}$/);
      await expectAccessible(page, page.url());
      await expectAccessible(page, `${new URL(page.url()).pathname}/edit`);

      await expectAccessible(page, "/app/meetings/calendar");
      await page.getByRole("button", { name: "Get my link" }).click();
      await expect(page.getByLabel("Your link", { exact: true })).toBeVisible();
      await expectAccessible(page, "/app/meetings/calendar");
      await page.getByRole("button", { name: "Turn off" }).click();
      await expect(page.getByRole("button", { name: "Get my link" })).toBeVisible();
    });

    test("engagement pages", async ({ page, request }) => {
      await signInAs(page, request, "mxp");
      for (const path of ["/app/recognition", "/app/announcements", "/app/announcements/new", "/app/check-ins", "/app/check-ins?tab=pulse", "/app/letter", "/app/people/49"])
        await expectAccessible(page, path);
      for (const path of ["/verify", "/verify?code=ABCD-EFGH-JKL"]) await expectAccessible(page, path);
    });

    test("growth pages", async ({ page, request }) => {
      await signInAs(page, request, "mxp");
      for (const path of ["/app/growth", "/app/growth?tab=reviews", "/app/growth?tab=learning", "/app/growth?tab=next", "/app/reviews", "/app/talent", "/app/growth/49"])
        await expectAccessible(page, path);
    });

    test("reports pages", async ({ page, request }) => {
      await signInAs(page, request, "mcvp");
      for (const path of ["/app/reports?lc=1002", "/app/reports/lcs", "/app/reports/impact", "/app/reports/targets?lc=1002"]) await expectAccessible(page, path);
    });

    test("compliance pages", async ({ page, request }) => {
      await signInAs(page, request, "mcvp");
      for (const path of ["/app/policies", "/app/policies/accepted", "/app/policies/new", "/app/concerns", "/app/cases", "/app/cases?tab=closed"]) await expectAccessible(page, path);
    });

    test("national recruitment pages", async ({ page, request }) => {
      await signInAs(page, request, "mcvp");
      for (const path of ["/app/recruitment", "/app/recruitment?lc=none", "/app/recruitment/cvs"]) await expectAccessible(page, path);
    });
  });
}
