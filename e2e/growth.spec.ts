import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a member sets a goal, records learning and says what they'd like next term", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await page.getByRole("link", { name: "Your growth" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your growth");
  await page.getByText("Add a goal", { exact: true }).click();
  await page.getByLabel("Goal", { exact: true }).fill("Bring 5 friends to the info session");
  await page.getByLabel("How you'll know it's done").fill("Names on the sign-up sheet");
  await page.getByRole("button", { name: "Add goal" }).click();
  await expect(page.getByRole("region", { name: "Goals for" })).toContainText("Bring 5 friends to the info session");

  await page.getByRole("link", { name: "Learning" }).click();
  await page.getByLabel("Name", { exact: true }).fill("LCC Winter");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("region", { name: "Conferences, courses and workshops" })).toContainText("LCC Winter");

  await page.getByRole("link", { name: "Next term" }).click();
  await page.getByRole("radio", { name: "Lead a team" }).check();
  await page.getByLabel("Why", { exact: true }).fill("I want to grow the marketing team.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/^Saved /)).toBeVisible();
});

test("their leader starts a review, writes their part and sees next-term plans", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Reviews" }).click();
  const row = page.getByRole("row", { name: /Nadia Haddad/ });
  await expect(row).toContainText("0 of 1");
  await row.getByRole("button", { name: "Start mid-term review for Nadia Haddad" }).click();
  await page.waitForURL(/\/app\/reviews\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("region", { name: "Nadia's part" })).toContainText("Nadia hasn't written their part yet.");

  const mine = page.getByRole("region", { name: "Your part as their leader" });
  await mine.getByLabel("What went well").fill("Came to every meeting and brought energy.");
  await mine.getByLabel("What to work on").fill("Speaking up in team meetings.");
  for (const [quality, level] of [
    ["Activating leadership", "Growing"],
    ["Demonstrating integrity", "Strength"],
    ["Enjoying participation", "Growing"],
    ["Living diversity", "Growing"],
    ["Striving for excellence", "Strength"],
    ["Acting sustainably", "Focus next"],
  ])
    await mine.getByRole("group", { name: quality }).getByRole("radio", { name: level }).check();
  await mine.getByLabel("Next steps").fill("Run one team meeting in January.");
  await mine.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Where it stands" })).toContainText("Waiting for their part");

  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Next term" }).click();
  await expect(page.getByRole("region", { name: "Want to lead" })).toContainText("Nadia Haddad");
  await expect(page.getByRole("region", { name: "Want to lead" })).toContainText("I want to grow the marketing team.");
});

test("the member reads it, writes their part and they mark it discussed", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  const card = page.getByRole("region", { name: "Your mid-term review" });
  await expect(card).toContainText("Rami Khoury wrote their part.");
  await card.getByRole("link", { name: "Write your part" }).click();
  await expect(page.getByRole("region", { name: "Leader's part" })).toContainText("Run one team meeting in January.");

  const mine = page.getByRole("region", { name: "Your part" });
  await mine.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("main").getByRole("alert").first()).toBeVisible();
  await mine.getByLabel("What went well").fill("Met the team and joined the info session.");
  await mine.getByLabel("What to work on").fill("Time between exams and AIESEC.");
  for (const quality of ["Activating leadership", "Demonstrating integrity", "Enjoying participation", "Living diversity", "Striving for excellence", "Acting sustainably"]) await mine.getByRole("group", { name: quality }).getByRole("radio", { name: "Growing" }).check();
  await mine.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Mark as discussed" }).click();
  await expect(page.getByRole("region", { name: "Where it stands" })).toContainText("Discussed on");
  await expect(page.getByRole("region", { name: "Your part" }).getByRole("button", { name: "Save" })).toHaveCount(0);
});

test("members can't open reviews, the next-term board or someone else's growth", async ({ page, request }) => {
  await signInAs(page, request, "member");
  for (const path of ["/app/reviews", "/app/talent", "/app/growth/49"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  }
});
