import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

const inDays = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(new Date(Date.now() + days * 86_400_000));
const today = inDays(0);

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("a member says when they're away and logs hours", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await page.goto("/app/away");
  await page.getByLabel("From", { exact: true }).fill(today);
  await page.getByLabel("To", { exact: true }).fill(today);
  await page.getByLabel("Reason", { exact: true }).selectOption({ label: "Exams" });
  await page.getByLabel("Note", { exact: true }).fill("Final exam at 10");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("region", { name: "Coming up" })).toContainText("Exams. Final exam at 10");

  await page.goto("/app/hours");
  await page.getByLabel("Hours", { exact: true }).fill("2");
  await page.getByLabel("What you did", { exact: true }).fill("Flyers for the info session");
  await page.getByLabel("Kind of work", { exact: true }).selectOption({ label: "Event" });
  await page.getByRole("button", { name: "Log hours" }).click();
  const logged = page.getByRole("region", { name: "Logged" });
  await expect(logged).toContainText("2 h, Flyers for the info session");
  await expect(logged).toContainText("Waiting");
});

test("a leader plans a meeting, sees who is away and takes attendance", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Meetings" }).click();
  await expect(page.getByRole("region", { name: "Away in the next 30 days" })).toContainText("Nadia Haddad");
  await page.getByRole("link", { name: "New meeting" }).click();
  await page.getByLabel("Title", { exact: true }).fill("General assembly");
  await page.getByLabel("Kind", { exact: true }).selectOption({ label: "General assembly" });
  await page.getByLabel("Date", { exact: true }).fill(today);
  await page.getByLabel("Starts", { exact: true }).fill("00:00");
  await page.getByLabel("Ends", { exact: true }).fill("23:59");
  await page.getByLabel("Place", { exact: true }).fill("AUB, West Hall 203");
  await page.getByRole("button", { name: "Plan meeting" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "General assembly" })).toBeVisible();
  const sheet = page.getByRole("region", { name: "Attendance" });
  await expect(sheet).toContainText("2 expected");
  await expect(sheet).toContainText("Away: exams");
  await sheet.getByRole("group", { name: "Nadia Haddad" }).getByRole("radio", { name: "Excused" }).check();
  await sheet.getByRole("button", { name: "Everyone else present" }).click();
  await sheet.getByRole("button", { name: "Save attendance" }).click();
  await expect(page.getByText("Attendance saved.")).toBeVisible();
  await expect(sheet).toContainText("1 of 2 came");

  await page.goto("/app/hours");
  const toConfirm = page.getByRole("region", { name: "To confirm" });
  await expect(toConfirm).toContainText("Nadia Haddad, 2 h");
  await toConfirm.getByRole("button", { name: "Confirm 2 h for Nadia Haddad" }).click();
  await expect(page.getByRole("region", { name: "To confirm" })).toHaveCount(0);
});

test("the member sees the meeting, their attendance and confirmed hours", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  const next = page.getByRole("region", { name: "Next meeting" });
  await expect(next).toContainText("General assembly");
  const ics = await page.request.get((await next.getByRole("link", { name: "Add to calendar" }).getAttribute("href"))!);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("SUMMARY:General assembly");

  await next.getByRole("link", { name: "General assembly" }).click();
  await expect(page.getByText("Excused", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Attendance" })).toHaveCount(0);

  await page.goto("/app/hours");
  await expect(page.getByRole("region", { name: "Logged" })).toContainText("Confirmed by Rami Khoury");
  await expect(page.getByText("2 h").first()).toBeVisible();
});

test("people outside the committee can't open its meetings", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto("/app/meetings");
  const href = await page.getByRole("link", { name: "General assembly" }).getAttribute("href");
  await page.context().clearCookies();
  await signInAs(page, request, "member");
  const response = await page.goto(href!);
  expect(response?.status()).toBe(404);
  expect((await page.request.get(`${href}/ics`)).status()).toBe(404);
});

test("a leader plans a weekly series, renames it from one meeting on and cancels the later ones", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto("/app/meetings/new");
  await page.getByLabel("Title", { exact: true }).fill("MXP touchpoint");
  await page.getByLabel("Date", { exact: true }).fill(inDays(1));
  await page.getByLabel("Starts", { exact: true }).fill("18:00");
  await page.getByLabel("Ends", { exact: true }).fill("19:00");
  await page.getByLabel("Place", { exact: true }).fill("AUB, West Hall 203");
  await expect(page.getByRole("link", { name: /Create a Google Meet link/ })).toHaveAttribute("href", "https://meet.new");
  await page.getByLabel("Repeat", { exact: true }).selectOption({ label: "Weekly" });
  await page.getByLabel("Meetings", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Plan meeting" }).click();
  await expect(page.getByText("Meeting 1 of 3")).toBeVisible();

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Weekly touchpoint");
  await page.getByRole("radio", { name: "This and later ones" }).check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Weekly touchpoint" })).toBeVisible();

  await page.goto("/app/meetings");
  const upcoming = page.getByRole("region", { name: "Upcoming meetings" });
  await expect(upcoming.getByRole("link", { name: "Weekly touchpoint" })).toHaveCount(3);
  await upcoming.getByRole("link", { name: "Weekly touchpoint" }).nth(1).click();
  await expect(page.getByText("Meeting 2 of 3")).toBeVisible();
  await page.getByRole("link", { name: "Cancel meeting" }).click();
  await page.getByRole("button", { name: "Cancel this and later ones" }).click();
  await expect(page.getByText("This meeting was cancelled.")).toBeVisible();

  await page.goto("/app/meetings");
  await expect(upcoming.getByText("Cancelled", { exact: true })).toHaveCount(2);
});

test("a member adds their meetings and away days to their calendar with a private link", async ({ page, request }) => {
  // The first fetch compiles the feed route.
  test.slow();
  await signInAs(page, request, "newcomer");
  await page.goto("/app/meetings");
  await page.getByRole("link", { name: "Calendar link" }).click();
  await page.getByRole("button", { name: "Get my link" }).click();
  const field = page.getByLabel("Your link", { exact: true });
  await expect(field).toHaveValue(/\/api\/calendar\/[\w-]+\.[\w-]+\.ics$/);
  const link = await field.inputValue();
  await expect(page.getByRole("link", { name: /Add to Google Calendar/ })).toHaveAttribute("href", /^https:\/\/calendar\.google\.com\/calendar\/r\?cid=webcal/);

  const feed = await request.get(link);
  expect(feed.headers()["content-type"]).toContain("text/calendar");
  const ics = await feed.text();
  expect(ics).toContain("SUMMARY:General assembly");
  expect(ics).toContain("SUMMARY:Away: exams");

  await page.getByRole("button", { name: "Get a new link" }).click();
  await expect(field).not.toHaveValue(link);
  expect((await request.get(link)).status()).toBe(404);
  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("button", { name: "Get my link" })).toBeVisible();
});
