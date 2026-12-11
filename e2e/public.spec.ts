import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers";

const STUB = "http://127.0.0.1:4010";

test.beforeEach(async ({ request }) => {
  await request.get(`${STUB}/__sheets?down=0`);
});

test("the home page shows the content the admin publishes", async ({ page, request }) => {
  await signInAs(page, request, "admin");
  await page.goto("/app/admin/content?tab=questions&edit=new");
  const editor = page.getByRole("region", { name: "Add a question" });
  await editor.getByLabel("Question").fill("Can I join in my first year?");
  await editor.getByLabel("Answer").fill("Yes. Most members join in their first or second year.");
  await editor.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Lead with purpose");
  await expect(page.getByRole("banner").getByRole("link", { name: "Member sign in" })).toBeVisible();
  await page.getByText("Can I join in my first year?").click();
  await expect(page.getByText("Most members join in their first or second year.")).toBeVisible();
});

test("an application explains each mistake, keeps the answers and then goes through", async ({ page, request }) => {
  await page.goto("/apply");
  await page.getByRole("button", { name: "Reject all" }).click();
  await page.getByLabel("Full name").fill("Maya Haddad");
  await page.getByLabel("Email").fill("maya@");
  await page.getByLabel("Phone").fill("+961 3 123 456");
  await page.getByLabel("University").selectOption("Lebanese American University");
  await page.getByLabel("Date of birth").fill("31/02/2005");
  await page.getByRole("button", { name: "Send application" }).click();

  const form = page.getByRole("region", { name: "Apply to join" });
  const summary = form.getByRole("alert");
  await expect(summary).toContainText("Fix 2 fields");
  await expect(page.getByText("Enter a full email address, like maya@lau.edu")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Maya Haddad");
  await summary.getByRole("link", { name: "date of birth" }).click();
  await expect(page.getByLabel("Date of birth")).toBeFocused();

  await page.getByLabel("Email").fill("maya@lau.edu");
  await page.getByLabel("Date of birth").fill("14 / 05 / 2005");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByRole("heading", { name: "Application sent" })).toBeFocused();
  await expect(page.getByText("Your application has reached AIESEC in LAU.")).toBeVisible();
  await expect(page.getByText("No, deleted 3 months after the round ends")).toBeVisible();

  const sent = await (await request.get(`${STUB}/sheets`)).json();
  expect(sent.at(-1)).toEqual({
    name: "Maya Haddad",
    email: "maya@lau.edu",
    phone: "+961 3 123 456",
    university: "Lebanese American University",
    birthday: "2005-05-14",
    keepForNextRound: false,
  });
});

test("an application that cannot reach the sheet says so and keeps the answers", async ({ page, request }) => {
  await request.get(`${STUB}/__sheets?down=1`);
  await page.goto("/apply");
  await page.getByRole("button", { name: "Reject all" }).click();
  await page.getByLabel("Full name").fill("Karim Saad");
  await page.getByLabel("Email").fill("karim@aub.edu.lb");
  await page.getByLabel("Phone").fill("+961 71 234 567");
  await page.getByLabel("University").selectOption("American University of Beirut");
  await page.getByLabel("Date of birth").fill("02/09/2004");
  await page.getByLabel(/Keep my details/).check();
  await page.getByRole("button", { name: "Send application" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toContainText("It did not reach us. Your answers are still here.");
  await expect(page.getByLabel("Full name")).toHaveValue("Karim Saad");
  await expect(page.getByLabel(/Keep my details/)).toBeChecked();
});

test("the privacy notice lists every cookie and opens cookie settings", async ({ page }) => {
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Reject all" }).click();
  await expect(page.getByRole("cell", { name: "__Host-session" })).toBeVisible();
  await page.getByRole("button", { name: "Cookie settings" }).first().click();
  await expect(page.getByRole("button", { name: "Allow all" })).toBeVisible();
});

test("an unknown address shows the site's not-found page", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
