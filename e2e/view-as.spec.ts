import { expect, test } from "@playwright/test";

import { application, deliver, signInAs } from "./helpers";

test("an admin views the portal as an LCVP MXP, can't save anything, and exits", async ({ page, request }) => {
  expect((await deliver(request, application("Nadia Saleh", "nadia@example.com"))).status()).toBe(200);
  await signInAs(page, request, "admin");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "View as" }).click();
  await expect(page.getByRole("heading", { name: "View as" })).toBeVisible();
  await page.getByRole("combobox", { name: "Role" }).selectOption({ label: "LCVP MXP" });
  await page.getByRole("combobox", { name: "Committee" }).selectOption({ label: "AIESEC in AUB" });
  await page.getByRole("button", { name: "View as" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Viewing as LCVP MXP, AIESEC in AUB. Read-only." })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Access" })).toHaveCount(0);
  await nav.getByRole("link", { name: /Recruitment/ }).click();
  await page.getByRole("link", { name: /Nadia Saleh/ }).click();
  await page.getByRole("button", { name: "Not selected" }).click();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByRole("button", { name: "Not selected" })).toBeVisible();

  await page.getByRole("button", { name: "Exit" }).click();
  await expect(page.getByRole("heading", { name: "View as" })).toBeVisible();
  await expect(page.getByText(/Viewing as/)).toHaveCount(0);
  await page.goto("/app/admin/audit");
  await expect(page.getByRole("row", { name: /Started viewing as another role/ }).first()).toBeVisible();
});
