import { expect, test } from "@playwright/test";

import { expectAccessible, signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

const inDays = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(new Date(Date.now() + days * 86_400_000));
let conference = "";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("an LCVP adds their LC's event but doesn't mark who took part", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Events" }).click();
  await page.getByRole("link", { name: "New event" }).click();
  await expect(page.getByLabel("Hosted by")).toHaveCount(0);
  await page.getByLabel("Title", { exact: true }).fill("Winter social");
  await page.getByLabel("Kind", { exact: true }).selectOption({ label: "Social" });
  await page.getByLabel("Starts on", { exact: true }).fill(inDays(0));
  await page.getByLabel("Starts at", { exact: true }).fill("00:00");
  await page.getByLabel("Ends at", { exact: true }).fill("23:59");
  await page.getByLabel("Place", { exact: true }).fill("Byblos");
  await page.getByRole("button", { name: "Add event" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Winter social" })).toBeVisible();
  const list = page.getByRole("region", { name: "Who took part" });
  await expect(list).toContainText("Nobody marked yet");
  await expect(list.getByRole("button", { name: "Add" })).toHaveCount(0);
});

test("the MCVP MXP adds an MC conference and marks who took part", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/events/new");
  await page.getByLabel("Title", { exact: true }).fill("National conference");
  await page.getByLabel("Kind", { exact: true }).selectOption({ label: "Conference" });
  await page.getByLabel("Hosted by", { exact: true }).selectOption({ label: "Member Committee" });
  await page.getByLabel("Starts on", { exact: true }).fill(inDays(0));
  await page.getByLabel("Starts at", { exact: true }).fill("00:00");
  await page.getByLabel("Ends on", { exact: true }).fill(inDays(1));
  await page.getByLabel("Ends at", { exact: true }).fill("12:00");
  await page.getByLabel("Place", { exact: true }).fill("Beirut");
  await page.getByRole("button", { name: "Add event" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "National conference" })).toBeVisible();
  conference = page.url();

  const list = page.getByRole("region", { name: "Who took part" });
  await list.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("Tick at least one person, then add.")).toBeVisible();
  await list.getByLabel("Find a member").fill("test");
  await expect(list.getByRole("checkbox", { name: "Lea Leader" })).toBeHidden();
  await list.getByRole("checkbox", { name: "Test Member" }).check();
  await list.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("Added 1 person.")).toBeVisible();

  await list.getByRole("checkbox", { name: "Lea Leader" }).check();
  await list.getByLabel("Took part as").selectOption({ label: "Organised" });
  await list.getByRole("button", { name: "Add" }).click();
  await expect(list).toContainText("2 people");
  await expect(list.getByLabel("How Lea Leader took part")).toHaveValue("ORGANISED");

  await list.getByLabel("How Lea Leader took part").selectOption({ label: "Facilitated" });
  await list.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(list.getByLabel("How Lea Leader took part")).toHaveValue("FACILITATED");

  await expectAccessible(page, new URL(conference).pathname);
  await expectAccessible(page, "/app/events");
  await expectAccessible(page, "/app/events/new");
});

test("an LCVP MXP marks only their own LC's members at an MC event", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto(conference);
  const list = page.getByRole("region", { name: "Who took part" });
  await expect(list).toContainText("Test Member");
  await expect(list.getByLabel("How Test Member took part")).toHaveCount(0);
  await expect(list.getByRole("checkbox", { name: "Sara Finance" })).toHaveCount(0);
  await list.getByRole("checkbox", { name: "Rami Khoury" }).check();
  await list.getByRole("button", { name: "Add" }).click();
  await expect(list).toContainText("3 people");
  await expect(list.getByLabel("How Rami Khoury took part")).toHaveValue("ATTENDED");
});

test("the member sees the event on Home, on their profile and as a badge", async ({ page, request }) => {
  await signInAs(page, request, "member");
  const home = page.getByRole("region", { name: "Upcoming events" });
  await expect(home).toContainText("National conference");
  await expect(home).toContainText("Winter social");

  await page.goto(conference);
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Attended");
  await expect(page.getByRole("region", { name: "Who took part" })).toHaveCount(0);
  const ics = await page.request.get(`${new URL(conference).pathname}/ics`);
  expect(await ics.text()).toContain("SUMMARY:National conference");

  await page.goto("/app/profile");
  await expect(page.getByRole("region", { name: "Events" })).toContainText("Attended, Member Committee");
  await expect(page.getByRole("region", { name: "Badges" })).toContainText("First event");
  await expectAccessible(page, "/app/profile");
});
