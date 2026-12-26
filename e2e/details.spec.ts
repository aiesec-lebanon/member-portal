import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a member checks what EXPA filled in and adds an emergency contact that leaders outside people roles do not see", async ({ browser, request }) => {
  const member = await (await browser.newContext()).newPage();
  await signInAs(member, request, "member");
  await expect(member.getByRole("heading", { name: "Check your details" })).toBeVisible();
  await member.getByRole("link", { name: "Check details" }).click();

  await expect(member.getByLabel("Phone", { exact: true })).toHaveValue("+961 71 234 567");
  await expect(member.getByLabel("Graduation year")).toHaveValue("2028");
  await member.getByLabel("Contact's name").fill("Mona Member");
  await member.getByRole("button", { name: "Save details" }).click();
  await expect(member.getByText("Add their phone number too.").first()).toBeVisible();

  await member.getByLabel("Relationship").fill("Mother");
  await member.getByLabel("Their phone").fill("03 123 456");
  await member.getByRole("button", { name: "Save details" }).click();
  await expect(member.getByRole("status")).toHaveText("Details saved.");
  await expect(member.getByRole("region", { name: "Emergency contact" })).toContainText("Mona Member, Mother");
  await expect(member.getByRole("region", { name: "Details" })).toContainText("Computer Science");

  await member.goto("/app");
  await expect(member.getByRole("heading", { name: "Check your details" })).toHaveCount(0);

  const leader = await (await browser.newContext()).newPage();
  await signInAs(leader, request, "leader");
  await leader.goto("/app/people/42");
  await expect(leader.getByRole("region", { name: "Details" })).toContainText("+961 71 234 567");
  await expect(leader.getByRole("region", { name: "Emergency contact" })).toHaveCount(0);
  await expect(leader.getByRole("region", { name: "Details" })).toContainText("Last signed in");
});

test("a member with nothing from EXPA can put the card off", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await expect(page.getByRole("heading", { name: "Add your details" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lea");
  await expect(page.getByRole("heading", { name: "Add your details" })).toHaveCount(0);
});
