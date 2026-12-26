import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

const now = new Date();
const start = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
const yy = (n: number) => String(n % 100).padStart(2, "0");
const TERM = `${yy(start)}.${yy(start + 1)}`;

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("an LCVP sees their committee's report, but not other committees or targets", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reports");
  await expect(page.getByText(`AIESEC in AUB in ${TERM} so far`)).toBeVisible();
  await expect(page.getByRole("region", { name: "People" })).toContainText("Members");
  await expect(page.getByRole("link", { name: "Set targets" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Reports" })).toHaveCount(0);

  await page.goto("/app/reports?lc=1001");
  await expect(page.getByText(`AIESEC in AUB in ${TERM} so far`)).toBeVisible();
  for (const path of ["/app/reports/lcs", "/app/reports/impact", "/app/reports/targets"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  }
  expect((await page.request.get(`/app/reports/lcs/csv?term=${TERM}`)).status()).toBe(404);
});

test("the MCVP sets targets, compares LCs, downloads them and opens the impact summary", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/reports?lc=1002");
  await page.getByRole("link", { name: "Set targets" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Set targets");
  await page.getByLabel("Members").fill("30");
  await page.getByLabel("Stayed from last term").fill("120");
  await page.getByRole("button", { name: "Save targets" }).click();
  await expect(page.getByText("Enter 100 or less.")).toBeVisible();
  await page.getByLabel("Stayed from last term").fill("70");
  await page.getByRole("button", { name: "Save targets" }).click();
  await page.waitForURL(/\/app\/reports\?lc=1002/);
  await expect(page.getByText("Target 30")).toBeVisible();
  await expect(page.getByText("Target 70%")).toBeVisible();
  await expect(page.getByRole("link", { name: "Change targets" })).toBeVisible();

  await page.getByRole("navigation", { name: "Reports" }).getByRole("link", { name: "All LCs" }).click();
  await expect(page.getByRole("row", { name: /AIESEC in AUB/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /All LCs/ })).toBeVisible();
  const csv = await page.request.get(`/app/reports/lcs/csv?term=${TERM}`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toMatch(/^"LC","Members","Joined",[^\n]*\r\n(.*\r\n)*"AIESEC in AUB",/);

  await page.getByRole("navigation", { name: "Reports" }).getByRole("link", { name: "Impact" }).click();
  await expect(page.getByRole("heading", { name: `AIESEC in Lebanon in ${TERM}` })).toBeVisible();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
});

test("members have no reports", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0);
  await page.goto("/app/reports");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});
