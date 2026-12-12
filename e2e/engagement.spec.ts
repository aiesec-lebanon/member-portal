import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

let reference = "";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a people lead posts an announcement and opens a pulse", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Announcements" }).click();
  await page.getByRole("link", { name: "New announcement" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Info session on Thursday");
  await page.getByLabel("Message", { exact: true }).fill("Bring a friend who wants to join.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Announcement posted.")).toBeVisible();
  await expect(page.getByRole("article")).toContainText("Info session on Thursday");

  await page.goto("/app/check-ins");
  await expect(page.getByRole("region", { name: "Might need a check-in" })).toContainText("Nobody stands out");
  await page.getByRole("link", { name: "Pulse" }).click();
  await page.getByLabel("Open for", { exact: true }).selectOption({ label: "A week" });
  await page.getByRole("button", { name: "Open pulse" }).click();
  await expect(page.getByText("No answers yet.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Not answered yet" })).toBeVisible();
});

test("a member reads it, answers the pulse, recognises someone and prints a letter", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await expect(page.getByRole("region", { name: "Announcements" })).toContainText("Bring a friend who wants to join.");
  const pulse = page.getByRole("region", { name: "A quick check-in from AIESEC in AUB" });
  await pulse.getByRole("button", { name: "Send" }).click();
  await expect(pulse.getByText("Pick an answer.")).toBeVisible();
  await pulse.getByRole("radio", { name: "Good", exact: true }).check();
  await pulse.getByLabel("Anything we should know?").fill("More socials please");
  await pulse.getByRole("button", { name: "Send" }).click();
  await expect(pulse).toHaveCount(0);

  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Recognition" }).click();
  await page.getByLabel("Who", { exact: true }).selectOption({ label: "Rami Khoury" });
  await page.getByLabel("Value it showed", { exact: true }).selectOption({ label: "Enjoying participation" });
  await page.getByLabel("What they did", { exact: true }).fill("Made my first assembly fun.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Recognition sent.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent" })).toContainText("Made my first assembly fun.");

  await page.goto("/app/profile");
  await page.getByRole("link", { name: "Membership letter" }).click();
  await page.getByRole("button", { name: "Get a letter to print" }).click();
  await page.waitForURL(/\/app\/letter\/[A-Z2-9]{12}$/);
  await expect(page.getByRole("article", { name: "Membership letter" })).toContainText("Nadia Haddad");
  reference = page.url().split("/").pop()!;
});

test("anyone can check the letter with its reference", async ({ page }) => {
  await page.goto("/verify");
  await page.getByLabel("Reference").fill(reference.toLowerCase().replace(/(.{4})(?!$)/g, "$1-"));
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByRole("heading", { name: /Issued to Nadia Haddad/ })).toBeVisible();
  await expect(page.locator("meta[name='robots']")).toHaveAttribute("content", /noindex/);
  await page.goto("/verify?code=ABCD-EFGH-JKLM");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("No letter has this reference");
});

test("the lead sees the recognition and logs a check-in on the member's page", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await expect(page.getByRole("region", { name: "You were recognised" })).toContainText("Made my first assembly fun.");
  await page.goto("/app/people/49");
  const checkIns = page.getByRole("region", { name: "Check-ins" });
  await checkIns.getByLabel("Log a check-in").fill("Settling in well; wants more socials.");
  await checkIns.getByRole("button", { name: "Save" }).click();
  await expect(checkIns).toContainText("Settling in well; wants more socials.");
  await expect(page.getByRole("region", { name: "Recognition" })).toBeVisible();

  await page.goto("/app/check-ins?tab=pulse");
  await expect(page.getByText("4 out of 5 from 1 answer so far.")).toBeVisible();
  const answers = page.getByRole("list").filter({ hasText: "More socials please" });
  await expect(answers.getByRole("listitem")).toHaveText(["Nadia HaddadGoodMore socials please"]);
  await expect(page.getByRole("heading", { name: "Not answered yet" })).toBeVisible();
});

test("members can't see check-ins or post announcements", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  for (const path of ["/app/check-ins", "/app/announcements/new"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  }
  await page.goto("/app/people/47");
  await expect(page.getByRole("region", { name: "Check-ins" })).toHaveCount(0);
});

test("a member sees a badge post before sharing it", async ({ page, request }) => {
  test.slow();
  await signInAs(page, request, "outgoing");
  await page.goto("/app/profile");
  await page.getByRole("region", { name: "Badges" }).getByRole("link", { name: "Share 2 terms" }).click();
  await page.waitForURL(/\/app\/profile\/badges\/terms$/);
  await expect(page.getByRole("heading", { name: "Share your badge" })).toBeVisible();
  await expect(page.getByRole("img", { name: "2 terms badge with your name, and AIESEC in Lebanon" })).toHaveJSProperty("naturalWidth", 1080, { timeout: 30_000 });
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue("I earned the 2 terms badge with AIESEC in Lebanon.");

  await page.getByRole("switch", { name: "Show my name" }).click();
  const alone = page.getByRole("img", { name: "2 terms badge, and AIESEC in Lebanon" });
  await expect(alone).toHaveAttribute("src", /name=0/);
  await expect(alone).toHaveJSProperty("naturalWidth", 1080, { timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Download image" })).toHaveAttribute("download", "aiesec-in-lebanon-terms-badge.png");

  const png = await page.request.get("/app/profile/badges/terms/image");
  expect(png.headers()["content-type"]).toBe("image/png");
  expect((await page.request.get("/app/profile/badges/buddy/image")).status()).toBe(404);
  expect((await page.goto("/app/profile/badges/buddy"))?.status()).toBe(404);
});
