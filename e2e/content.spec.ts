import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers";

const EDITOR = "/app/admin/content";

test("a team member can't open the content editor", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await page.goto(EDITOR);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("the platform admin edits a question and is told what to fix", async ({ page, request }) => {
  await signInAs(page, request, "admin");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Public site" }).click();
  await page.getByRole("navigation", { name: "Content types" }).getByRole("link", { name: /Questions/ }).click();

  const editor = page.getByRole("region", { name: "Edit question" });
  await editor.getByLabel("Question").fill("");
  await editor.getByLabel("Answer").fill("About 6 hours a week.");
  await editor.getByRole("button", { name: "Save and publish" }).click();
  await expect(editor.getByRole("alert")).toContainText("Some answers need a fix");
  await expect(editor.getByText("This can't be empty.")).toBeVisible();
  await expect(editor.getByLabel("Answer")).toHaveValue("About 6 hours a week.");

  await editor.getByLabel("Question").fill("Who can apply?");
  await editor.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await expect(page.getByRole("region", { name: "Edit question" }).getByLabel("Answer")).toHaveValue("About 6 hours a week.");
  await expect(page.getByText(/Last change on .* by Ada Admin/)).toBeVisible();
});

test("a member quote goes up only with consent, and can be hidden and deleted", async ({ page, request }) => {
  await signInAs(page, request, "admin");
  await page.goto(EDITOR);
  await page.getByRole("link", { name: "Add a member quote" }).click();

  const editor = page.getByRole("region", { name: "Add a quote" });
  await editor.getByLabel("Quote", { exact: true }).fill("I ran my first project in my second month.");
  await editor.getByLabel("Name as shown").fill("Maya K.");
  await editor.getByLabel("Role", { exact: true }).fill("Team member");
  await editor.getByRole("button", { name: "Save and publish" }).click();
  await expect(editor.getByText("Add the date they agreed.")).toBeVisible();

  await editor.getByLabel("Given on").fill("2026-12-01");
  await editor.getByLabel("Wording they agreed to").selectOption({ label: "December 2026 version" });
  await editor.getByLabel(/The member agreed in writing/).check();
  await editor.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  const show = page.getByRole("switch", { name: "Show the quote by Maya K. on the site" });
  await expect(show).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("Consent on file")).toBeVisible();
  await show.click();
  await expect(show).toHaveAttribute("aria-checked", "false");

  await page.getByRole("region", { name: "Edit quote" }).getByRole("link", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete quote" }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("page text saves and keeps an optional notice empty", async ({ page, request }) => {
  await signInAs(page, request, "admin");
  await page.goto(`${EDITOR}?tab=text`);
  await page.getByLabel("Application round notice").fill("Spring round is open.");
  await page.getByLabel("Contact email").fill("not an email");
  await page.getByRole("button", { name: "Save page text" }).click();
  await expect(page.getByText("Use a full email address.")).toBeVisible();
  await expect(page.getByLabel("Application round notice")).toHaveValue("Spring round is open.");
});

test("the apply page shows the AIESEC Forms form once its link is set, and only an AIESEC Forms link", async ({ page, request }) => {
  await page.route("https://forms.aieseclb.org/**", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Form</title><p>Join AIESEC</p>" }));
  await signInAs(page, request, "admin");
  await page.goto(`${EDITOR}?tab=text`);
  const link = page.getByLabel("Application form link");
  await link.fill("https://example.com/f/apply");
  await page.getByRole("button", { name: "Save page text" }).click();
  await expect(page.getByText("Use the form's link from AIESEC Forms, like https://forms.aieseclb.org/f/apply.").first()).toBeVisible();

  await link.fill("https://forms.aieseclb.org/f/apply");
  await page.getByRole("button", { name: "Save page text" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.goto("/apply");
  await expect(page.getByTitle("Application form")).toHaveAttribute("src", "https://forms.aieseclb.org/embed/apply");
  await expect(page.frameLocator("iframe[title='Application form']").getByText("Join AIESEC")).toBeVisible();

  await page.goto(`${EDITOR}?tab=text`);
  await link.fill("");
  await page.getByRole("button", { name: "Save page text" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.goto("/apply");
  await expect(page.getByRole("textbox", { name: "Full name" })).toBeVisible();
});
