import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers";

test.describe.configure({ mode: "serial" });

test("a newcomer sees their first weeks on Home and ticks a task", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  const card = page.getByRole("region", { name: "Your first weeks" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: "Check your details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check your details" })).toHaveCount(0);

  await card.getByRole("link", { name: "Open checklist" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your first weeks" })).toBeVisible();
  const tick = page.getByRole("button", { name: "Done: Join your team's group chat" });
  await tick.click();
  await expect(tick).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Done: Pick a buddy" })).toHaveCount(0);
  await expect(page.getByText("Your MXP team picks one for you.")).toBeVisible();
});

test("the LCVP MXP picks a buddy and ticks their own task", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Onboarding" }).click();
  await expect(page.getByRole("link", { name: /Newcomers \d+/ })).toHaveAttribute("aria-current", "page");
  const row = page.getByRole("row", { name: /Nadia Haddad/ });
  await expect(row).toContainText("None yet");
  await row.getByRole("link", { name: /Nadia Haddad/ }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Nadia Haddad" })).toBeVisible();
  await page.getByRole("combobox", { name: "Buddy" }).selectOption({ label: "Rami Khoury" });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("combobox", { name: "Change buddy" })).toBeVisible();
  const tick = page.getByRole("button", { name: "Done: Add them to the team drive and group chat" });
  await tick.click();
  await expect(tick).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^Done .+ by Nadia Haddad$/)).toBeVisible();
});

test("the newcomer sees their buddy on Home", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await expect(page.getByText("Your buddy is Rami Khoury")).toBeVisible();
});

test("the buddy sees the newcomer on Home", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await expect(page.getByRole("region", { name: "You're Nadia's buddy" })).toBeVisible();
});

test("a leaver answers the exit survey and writes a handover", async ({ page, request }) => {
  await signInAs(page, request, "outgoing");
  const card = page.getByRole("region", { name: "Before you go" });
  await card.getByRole("link", { name: "Open checklist" }).click();

  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Pick a number from 0 to 10.")).toBeVisible();
  await page.getByLabel("The main reason you're leaving").selectOption({ label: "Studies" });
  await page.getByRole("radio", { name: "8 of 10" }).check({ force: true });
  await page.getByLabel("Anything else we should know").fill("Final exams this term.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/^Sent \d/)).toBeVisible();

  await page.getByRole("link", { name: "Write your handover" }).click();
  await page.getByLabel("Your handover").fill("Sponsor contacts are in the team drive.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/^Saved /)).toBeVisible();
});

test("the LCVP MXP reads the leaver's answers and handover", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto("/app/onboarding?kind=leaving");
  const row = page.getByRole("row", { name: /Omar Saleh/ });
  await expect(row).toContainText("Sent");
  await row.getByRole("link", { name: /Omar Saleh/ }).click();
  await expect(page.getByRole("region", { name: "Exit survey" })).toContainText("Studies");
  await expect(page.getByRole("region", { name: "Exit survey" })).toContainText("8 of 10");
  await expect(page.getByRole("region", { name: "Handover" })).toContainText("Sponsor contacts are in the team drive.");
});

test("the LCVP MXP adds a task to the newcomers' checklist", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto("/app/onboarding/setup");
  const newcomers = page.getByRole("region", { name: "Newcomers" });
  await newcomers.getByText("Add a task").click();
  const form = newcomers.locator("details[open]");
  await form.getByLabel("Task", { exact: true }).fill("Visit the LC office");
  await form.getByLabel("Days after starting").fill("200");
  await form.getByRole("button", { name: "Add" }).click();
  await expect(form.getByText("Use 0 to 120 days.")).toBeVisible();
  await form.getByLabel("Days after starting").fill("12");
  await form.getByRole("button", { name: "Add" }).click();
  await expect(newcomers.getByText("Visit the LC office")).toBeVisible();
  await expect(newcomers.getByText("The member, day 12")).toBeVisible();
});
