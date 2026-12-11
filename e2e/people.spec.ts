import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a team member has no directory", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "People" })).toHaveCount(0);
  await page.goto("/app/people");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("an LCVP sees their LC and opens only their function's profiles", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "People" }).click();

  const table = page.getByRole("region", { name: "Members" });
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(table.getByRole("link", { name: "Test Member" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Sara Finance" })).toHaveCount(0);
  await expect(table).toContainText("Sara Finance");

  await page.getByRole("searchbox", { name: "Search by name or EXPA ID" }).fill("sara");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(table.getByRole("row")).toHaveCount(2);

  await page.goto("/app/people");
  await table.getByRole("link", { name: "Test Member" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Member");
  await expect(page.getByRole("region", { name: "Role history" })).toContainText("Team Member");

  await page.goto("/app/people/44");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
