import { expect, test } from "@playwright/test";

import { signInAs, syncFromGis } from "./helpers";

test.describe.configure({ mode: "serial" });

let caseUrl = "";

test.beforeAll(async ({ request }) => {
  await syncFromGis(request);
});

test("the MCVP adds a policy for every member", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/policies");
  await page.getByRole("link", { name: "Add a policy" }).click();
  await page.getByLabel("Title").fill("Code of conduct");
  await page.getByLabel("What it says").fill("Treat everyone with respect.");
  await page.getByLabel("Link to the full document").fill("http://example.org");
  await page.getByRole("button", { name: "Save policy" }).click();
  await expect(page.getByText("Use a full web address that starts with https://")).toBeVisible();
  await page.getByLabel("Link to the full document").fill("");
  await page.getByRole("button", { name: "Save policy" }).click();
  await expect(page.getByText("Policy saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Code of conduct" })).toBeVisible();
});

test("a member accepts it from Home", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await expect(page.getByRole("heading", { name: "A policy to accept" })).toBeVisible();
  await page.getByRole("link", { name: "Read and accept" }).click();
  await page.getByRole("button", { name: "I accept Code of conduct" }).click();
  await expect(page.getByText(/^Accepted /)).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "A policy to accept" })).toHaveCount(0);
});

test("the LC's people lead sees who hasn't accepted, but can't write policies", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.goto("/app/policies/accepted");
  const card = page.getByRole("region", { name: "Code of conduct" });
  await expect(card).toContainText(/1 of \d+ accepted/);
  await expect(card.getByRole("link", { name: "Rami Khoury" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Nadia Haddad" })).toHaveCount(0);
  await page.goto("/app/policies/new");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});

test("a member raises a concern by name and another anonymously", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await page.goto("/app/concerns");
  await page.getByLabel("What it's about").selectOption({ label: "Behaviour towards others" });
  await page.getByLabel("What happened").fill("A team leader shouted at me after the general assembly.");
  await page.getByLabel("AIESEC in AUB").check();
  await page.getByRole("button", { name: "Send concern" }).click();
  await expect(page.getByText("Sent. You'll see below when someone is handling it.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Your concerns" })).toContainText("Received");

  await page.getByLabel("What it's about").selectOption({ label: "Money or property" });
  await page.getByLabel("What happened").fill("Event money went missing.");
  await page.getByLabel("The MC only").check();
  await page.getByLabel("Send it anonymously").check();
  await page.getByRole("button", { name: "Send concern" }).click();
  await expect(page.getByText(/^Sent anonymously/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Your concerns" }).getByRole("listitem")).toHaveCount(1);
});

test("the LC's handler takes the case, adds a note and closes it", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await expect(page.getByRole("heading", { name: "A new concern" })).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("link", { name: "Cases" }).click();
  await expect(page.getByRole("link", { name: "Money or property" })).toHaveCount(0);
  await page.getByRole("link", { name: "Behaviour towards others" }).click();
  await page.waitForURL(/\/app\/cases\/[0-9a-f-]{36}$/);
  caseUrl = new URL(page.url()).pathname;
  await expect(page.getByText(/Raised .* by Nadia Haddad\./)).toBeVisible();
  await page.getByRole("button", { name: "Take it" }).click();
  await expect(page.getByText("Handled by you.")).toBeVisible();
  await page.getByLabel("Add a note").fill("Spoke with both of them.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByRole("region", { name: "History and notes" })).toContainText("Spoke with both of them.");
  await page.getByText("Close the case").click();
  await page.getByLabel("Outcome").selectOption({ label: "Support or guidance given" });
  await page.getByLabel("What was decided").fill("Agreed how feedback is given in the team.");
  await page.getByRole("button", { name: "Close case" }).click();
  await expect(page.getByRole("region", { name: "Where it stands" })).toContainText("Support or guidance given");
});

test("the sender sees it closed, without the outcome", async ({ page, request }) => {
  await signInAs(page, request, "newcomer");
  await page.goto("/app/concerns");
  const mine = page.getByRole("region", { name: "Your concerns" });
  await expect(mine).toContainText("Closed");
  await expect(mine).not.toContainText("Support or guidance");
});

for (const who of ["member", "leader"] as const) {
  test(`a ${who} without the right can't open cases or see who accepted`, async ({ page, request }) => {
    await signInAs(page, request, who);
    await expect(page.getByRole("link", { name: "Cases" })).toHaveCount(0);
    for (const path of ["/app/cases", caseUrl, "/app/policies/accepted"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    }
  });
}

test("the MC sees every case and deletes a closed one", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/cases");
  await expect(page.getByRole("link", { name: "Money or property" })).toBeVisible();
  await page.goto(caseUrl);
  await page.getByText("Delete case").click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByText("Case deleted.")).toBeVisible();
});
