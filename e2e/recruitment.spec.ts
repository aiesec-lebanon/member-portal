import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { application, deliver, signInAs } from "./helpers";

test.describe.configure({ mode: "serial" });

test("AIESEC Forms delivers signed applications, and nothing else gets in", async ({ request }) => {
  expect((await deliver(request, { event: "test", testId: randomUUID(), formId: "form", sentAt: new Date().toISOString() })).status()).toBe(200);
  expect((await deliver(request, application("Lea Haddad", "lea@example.com"))).status()).toBe(200);
  expect((await deliver(request, application("Karim Nassar", "karim@example.com"))).status()).toBe(200);
  const unsigned = await request.post("/api/forms/applications", { data: application("Fake", "fake@example.com") });
  expect(unsigned.status()).toBe(401);
});

test("the LCVP MXP moves an applicant through the steps and records the decision", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Recruitment" }).click();
  await expect(page.getByRole("heading", { name: "Recruitment" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: /Applied \d+/ })).toBeVisible();

  await page.getByRole("link", { name: /Lea Haddad/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lea Haddad");
  await expect(page.getByText("To lead a team.")).toBeVisible();

  await page.getByText("Set the time and interviewers").click();
  await page.getByLabel("Time, in Beirut").fill("2027-02-10T17:00");
  await page.getByRole("checkbox", { name: "Rami Khoury" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Interview" }).locator("..")).toContainText("10 Feb, 17:00 · Rami Khoury");

  await page.getByRole("button", { name: "Move to Interviewed" }).click();
  await expect(page.locator("li[aria-current='step']")).toContainText("Interviewed");

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Recruitment/ }).click();
  await page.getByRole("link", { name: "Your interviews" }).click();
  await page.getByRole("radio", { name: "4 Strong" }).first().check({ force: true });
  await page.getByLabel("Note").fill("Clear examples.");
  await page.getByRole("button", { name: "Save scorecard" }).click();
  await expect(page.getByText("1 of 8 scored")).toBeVisible();

  await page.goto("/app/recruitment");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: /Interviewed 1/ }).click();
  await page.getByRole("link", { name: /Lea Haddad/ }).click();
  await expect(page.getByText("of 4, average of 1 scorecard")).toBeVisible();
  await page.getByRole("button", { name: "Joined" }).click();
  await expect(page.getByText("Add Lea in EXPA so they can sign in to the portal.")).toBeVisible();
});

test("a member without recruitment rights has no Recruitment page", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Recruitment" })).toHaveCount(0);
  await page.goto("/app/recruitment");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("the MCVP MXP sees every LC, adds a round and sees the form is connected", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/recruitment");
  await expect(page.getByRole("row", { name: /AIESEC in AUB/ })).toBeVisible();
  await expect(page.getByText(/Connected\. Last application/)).toBeVisible();

  await page.getByText("Add", { exact: true }).click();
  await page.getByLabel("Name").fill("Spring 2027");
  await page.getByLabel("Opens").fill("2027-02-01");
  await page.getByLabel("Closes").fill("2027-03-01");
  await page.getByRole("button", { name: "Add round" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Spring 2027" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Access" }).click();
  await expect(page.getByRole("checkbox", { name: "MCM IM: Admin" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Other LCVPs: Interview" }).uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. It applies from each person's next page.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Other LCVPs: Interview" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "MCM IM: Admin" })).toBeChecked();
});
