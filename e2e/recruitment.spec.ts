import { createHmac, randomUUID } from "node:crypto";

import { type APIRequestContext, expect, test } from "@playwright/test";

import { signInAs } from "./helpers";

const SECRET = "e2e-forms-webhook-secret";

async function deliver(request: APIRequestContext, body: Record<string, unknown>) {
  const raw = JSON.stringify(body);
  const at = Math.floor(Date.now() / 1000);
  return request.post("/api/forms/applications", {
    data: raw,
    headers: {
      "content-type": "application/json",
      "x-aiesec-forms-timestamp": String(at),
      "x-aiesec-forms-signature": `v1=${createHmac("sha256", SECRET).update(`${at}.${raw}`).digest("hex")}`,
    },
  });
}

const application = (name: string, email: string) => ({
  event: "response.created",
  responseId: randomUUID(),
  submittedAt: new Date().toISOString(),
  form: { id: "form", title: "Join AIESEC", slug: "apply" },
  respondent: null,
  answers: [
    { fieldId: "f_1", label: "Full name", type: "short_text", value: name },
    { fieldId: "f_2", label: "Email", type: "email", value: email },
    { fieldId: "f_5", label: "University", type: "dropdown", value: "American University of Beirut" },
    { fieldId: "f_7", label: "Which area interests you most?", type: "multiple_choice", value: "Marketing" },
    { fieldId: "f_8", label: "Why do you want to join AIESEC?", type: "long_text", value: "To lead a team." },
    { fieldId: "f_10", label: "Keep for the next round", type: "consent", value: true },
  ],
});

test.describe.configure({ mode: "serial" });

test("AIESEC Forms delivers signed applications, and nothing else gets in", async ({ request }) => {
  expect((await deliver(request, { event: "test", testId: randomUUID(), formId: "form", sentAt: new Date().toISOString() })).status()).toBe(200);
  expect((await deliver(request, application("Lea Haddad", "lea@example.com"))).status()).toBe(200);
  expect((await deliver(request, application("Karim Nassar", "karim@example.com"))).status()).toBe(200);
  const unsigned = await request.post("/api/forms/applications", { data: application("Fake", "fake@example.com") });
  expect(unsigned.status()).toBe(401);
});

test("the LCVP MXP moves an applicant through the steps and records the decision", async ({ page, request }) => {
  await signInAs(page, request, "mxp");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Recruitment" }).click();
  await expect(page.getByRole("heading", { name: "Recruitment" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: /Applied 2/ })).toBeVisible();

  await page.getByRole("link", { name: /Lea Haddad/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lea Haddad");
  await expect(page.getByText("To lead a team.")).toBeVisible();

  await page.getByText("Set the time and interviewers").click();
  await page.getByLabel("Time, in Beirut").fill("2027-02-10T17:00");
  await page.getByRole("checkbox", { name: "Rami Khoury" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Interview" }).locator("..")).toContainText("10 Feb, 17:00 · Rami Khoury");

  await page.getByRole("button", { name: "Move to Interviewed" }).click();
  await expect(page.locator("li[aria-current='step']")).toContainText("Interviewed");

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Recruitment/ }).click();
  await page.getByRole("link", { name: "Your interviews" }).click();
  await page.getByRole("radio", { name: "4 Strong" }).first().check({ force: true });
  await page.getByLabel("Note").fill("Clear examples.");
  await page.getByRole("button", { name: "Save scorecard" }).click();
  await expect(page.getByText("1 of 8 scored")).toBeVisible();

  await page.goto("/app/recruitment");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: /Interviewed 1/ }).click();
  await page.getByRole("link", { name: /Lea Haddad/ }).click();
  await expect(page.getByText("of 4, average of 1 scorecard")).toBeVisible();
  await page.getByRole("button", { name: "Joined" }).click();
  await expect(page.getByText("Add Lea in EXPA so they can sign in to the portal.")).toBeVisible();
});

test("a member without recruitment rights has no Recruitment page", async ({ page, request }) => {
  await signInAs(page, request, "member");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Recruitment" })).toHaveCount(0);
  await page.goto("/app/recruitment");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("the MCVP MXP sees every LC, adds a round and sees the form is connected", async ({ page, request }) => {
  await signInAs(page, request, "mcvp");
  await page.goto("/app/recruitment");
  await expect(page.getByRole("row", { name: /AIESEC in AUB/ })).toBeVisible();
  await expect(page.getByText(/Connected\. Last application/)).toBeVisible();

  await page.getByText("Add", { exact: true }).click();
  await page.getByLabel("Name").fill("Spring 2027");
  await page.getByLabel("Opens").fill("2027-02-01");
  await page.getByLabel("Closes").fill("2027-03-01");
  await page.getByRole("button", { name: "Add round" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Spring 2027" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Access" }).click();
  await expect(page.getByRole("checkbox", { name: "MCM IM: Admin" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Other LCVPs: Interview" }).uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved. It applies from each person's next page.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Other LCVPs: Interview" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "MCM IM: Admin" })).toBeChecked();
});
