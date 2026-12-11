import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("an MC member adds an offer, members use it, and every change is audited", async ({ browser, request }) => {
  const mc = await (await browser.newContext()).newPage();
  await signInAs(mc, request, "admin");
  await mc.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Benefits" }).click();
  await mc.getByRole("link", { name: "Add an offer" }).first().click();

  const form = mc.getByRole("region", { name: "Add an offer" });
  await form.getByLabel("Partner").fill("Gym 961");
  await form.getByLabel("Website").fill("http://gym961.example");
  await form.getByRole("button", { name: "Save offer" }).click();
  await expect(form.getByText("Use a full web address that starts with https://")).toBeVisible();
  await expect(form.getByText("Pick a category.")).toBeVisible();
  await expect(form.getByLabel("Partner")).toHaveValue("Gym 961");

  await form.getByLabel("Category").selectOption("HEALTH");
  await form.getByLabel("Offer", { exact: true }).fill("Free first month");
  await form.getByLabel("How to use it").fill("Give the code at reception.");
  await form.getByLabel("Code").fill("AIESEC961");
  await form.getByLabel("Website").fill("https://gym961.example");
  await form.getByRole("button", { name: "Save offer" }).click();
  await expect(mc.getByRole("status")).toHaveText("Offer saved.");
  await expect(mc.getByRole("article", { name: "Free first month" })).toContainText("Changed");

  const memberContext = await browser.newContext();
  await memberContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const member = await memberContext.newPage();
  await signInAs(member, request, "member");
  await member.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Benefits" }).click();
  const card = member.getByRole("article", { name: "Free first month" });
  await expect(card).toContainText("Gym 961");
  await expect(card.getByRole("link", { name: /Visit Gym 961/ })).toHaveAttribute("href", "https://gym961.example");
  await card.getByRole("button", { name: "Copy code AIESEC961" }).click();
  await expect(card.getByRole("button", { name: "Code copied" })).toBeVisible();
  expect(await member.evaluate(() => navigator.clipboard.readText())).toBe("AIESEC961");
  await expect(member.getByRole("link", { name: "Add an offer" })).toHaveCount(0);
  await expect(card.getByRole("link", { name: /Edit/ })).toHaveCount(0);

  await mc.getByRole("link", { name: "Edit Free first month" }).click();
  await mc.getByLabel("Offer", { exact: true }).fill("Free first two months");
  await mc.getByRole("button", { name: "Save offer" }).click();
  await mc.getByRole("link", { name: "Edit Free first two months" }).click();
  await mc.getByRole("link", { name: "Delete" }).click();
  await mc.getByRole("button", { name: "Delete offer" }).click();
  await expect(mc.getByRole("status")).toHaveText("Offer deleted.");

  await member.reload();
  await expect(member.getByText("No offers right now")).toBeVisible();

  await mc.getByRole("link", { name: "Audit log" }).click();
  for (const what of ["Added a partner offer", "Edited a partner offer", "Deleted a partner offer"]) {
    await expect(mc.getByRole("row", { name: new RegExp(`Ada Admin.*${what}`) })).toBeVisible();
  }
});

test("only MC members can open the offer editor", async ({ page, request }) => {
  await signInAs(page, request, "leader");
  await page.goto("/app/benefits/new");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
