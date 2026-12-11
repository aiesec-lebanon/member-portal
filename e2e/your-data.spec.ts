import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { signInAs } from "./helpers";

test("a member downloads their data, asks for deletion and the DPO deletes it", async ({ browser, request }) => {
  const member = await (await browser.newContext()).newPage();
  await signInAs(member, request, "leaver");
  await member.getByRole("link", { name: "Your data" }).click();

  const download = member.waitForEvent("download");
  await member.getByRole("link", { name: "Download my data" }).click();
  const file = JSON.parse(readFileSync((await (await download).path())!, "utf8"));
  expect(file.person.fullName).toBe("Lina Leaver");
  expect(file.positions).toHaveLength(1);

  await member.getByRole("link", { name: "Ask for deletion" }).click();
  await member.getByRole("button", { name: "Send the request" }).click();
  await expect(member.getByRole("status")).toContainText("You asked on");

  const admin = await (await browser.newContext()).newPage();
  await signInAs(admin, request, "admin");
  await admin.getByRole("link", { name: "Privacy requests" }).click();
  await admin.getByRole("row", { name: /Lina Leaver/ }).getByRole("link", { name: "Delete data" }).click();
  await admin.getByRole("button", { name: "Delete their data" }).click();
  await expect(admin.getByText("No open requests.")).toBeVisible();
  await admin.getByRole("navigation", { name: "Request status" }).getByRole("link", { name: "Done" }).click();
  await expect(admin.getByRole("row", { name: /Lina Leaver/ })).toBeVisible();

  await member.reload();
  await expect(member).toHaveURL(/\/signin/);

  await admin.getByRole("link", { name: "Audit log" }).click();
  await expect(admin.getByRole("row", { name: /Ada Admin.*Closed a privacy request/ }).first()).toBeVisible();
});

test("a member can't open the privacy queue or the audit log", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await expect(page.getByRole("link", { name: "Privacy requests" })).toHaveCount(0);
  for (const path of ["/app/admin/privacy", "/app/admin/audit"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
});
