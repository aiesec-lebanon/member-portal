import { expect, test } from "@playwright/test";

import { expectAccessible, signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("an admin connects ClickUp and links who didn't match", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await page.context().clearCookies();
  await signInAs(page, request, "admin");
  await page.goto("/app/admin/clickup");
  await page.getByLabel("Personal API token", { exact: true }).fill("pk_e2e_WRONG_123456");
  await page.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("ClickUp didn't accept this token.")).toBeVisible();
  await page.getByLabel("Personal API token", { exact: true }).fill("pk_e2e_TOKEN_123456");
  await page.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("Token saved.")).toBeVisible();
  await expect(page.getByLabel("Personal API token", { exact: true })).toHaveValue("");

  await page.getByLabel("List link or ID", { exact: true }).fill("https://app.clickup.com/9018/v/li/901");
  await page.getByLabel("Committee", { exact: true }).selectOption({ label: "AIESEC in LAU" });
  await page.getByRole("button", { name: "Connect list" }).click();
  await expect(page.getByText("List connected and synced.")).toBeVisible();
  const lists = page.getByRole("region", { name: "Lists" });
  await expect(lists).toContainText("Marketing sprint");
  await expect(lists).toContainText("Complete, Closed");

  const people = page.getByRole("region", { name: "People" });
  await expect(people).toContainText("guest@example.org");
  const lea = people.getByRole("listitem").filter({ hasText: "lea@example.org" });
  await lea.getByLabel("Member for lea@example.org").selectOption({ label: "Lea Leader" });
  await lea.getByRole("button", { name: "Link" }).click();
  await expect(people.getByLabel("Member for lea@example.org")).toHaveCount(0);
  await expect(people.getByText("Linked people (2)")).toBeVisible();
  await expectAccessible(page, "/app/admin/clickup");
  await expectAccessible(page, "/app/admin/clickup/901");
});

test("a team leader sets hours on their team's delivered tasks", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await expect(page.getByRole("link", { name: "Set hours for delivered tasks (1 waiting)" })).toBeVisible();
  await page.goto("/app/hours/tasks");
  const table = page.getByRole("region", { name: "Need hours" });
  await expect(table).toContainText("Flyers for the info session");
  await expect(table).toContainText("Booth plan for the career fair");
  await expect(table).not.toContainText("Marketing budget review");
  await page.getByLabel("Hours for Test Member, Flyers for the info session").fill("2.1");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Use 0.25 to 200 hours, in quarter hours.")).toBeVisible();
  await page.getByLabel("Hours for Test Member, Flyers for the info session").fill("2.5");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Saved hours for 1 task.")).toBeVisible();

  await page.getByRole("link", { name: /Hours set/ }).click();
  const set = page.getByRole("region", { name: "Hours set" });
  await expect(set).toContainText("Instagram posts for recruitment week");
  await expect(page.getByLabel("Hours for Test Member, Flyers for the info session")).toHaveValue("2.5");
  await expectAccessible(page, "/app/hours/tasks?show=set");
  await expectAccessible(page, "/app/hours/tasks");
});

test("the member sees their delivered tasks and the hours they brought", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await page.goto("/app/hours");
  const tasks = page.getByRole("region", { name: "Delivered tasks" });
  await expect(tasks).toContainText("Flyers for the info session");
  await expect(tasks).toContainText("2.5 h");
  await expect(tasks).toContainText("1.5 h");
  await expect(page.locator(".stat-card", { hasText: "From tasks" })).toContainText("4 hours");
  await expect(page.getByRole("link", { name: /Log hours/ })).toHaveCount(0);
  await expectAccessible(page, "/app/hours");
});
