import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a team member sees who is in their LC by team, and opens only themselves", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "People" }).click();

  const marketing = page.getByRole("article", { name: "Marketing team" });
  await expect(marketing).toContainText("Lea Leader");
  await expect(marketing.getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "View" })).toHaveCount(0);
  await marketing.getByRole("link", { name: "Test Member" }).click();
  await expect(page).toHaveURL(/\/app\/profile$/);

  await page.goto("/app/people/43");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("an LCVP sees their LC and opens only their function's profiles", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "People" }).click();

  await expect(page.getByRole("article", { name: "Finance team" })).toContainText("Sara Finance");
  await expect(page.getByRole("article", { name: "Finance team" }).getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Term" })).toContainText("Term 26.27");

  await page.getByRole("navigation", { name: "View" }).getByRole("link", { name: "List" }).click();
  const table = page.getByRole("region", { name: "Members" });
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(table.getByRole("link", { name: "Test Member" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Sara Finance" })).toHaveCount(0);
  await expect(table).toContainText("Sara Finance");

  await page.getByRole("searchbox", { name: "Search by name or EXPA ID" }).fill("sara");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(table.getByRole("row")).toHaveCount(2);

  await page.goto("/app/people");
  await page.getByRole("article", { name: "Marketing team" }).getByRole("link", { name: "Test Member" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Member");
  await expect(page.getByRole("region", { name: "Role history" })).toContainText("Team Member");
  await expect(page.getByRole("region", { name: "Details" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Emergency contact" })).toHaveCount(0);

  await page.goto("/app/people/44");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
