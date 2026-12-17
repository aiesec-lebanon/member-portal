import { createHmac, randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

const STUB = "http://127.0.0.1:4010";
export const CRON_SECRET = "e2e-cron-secret-at-least-32-characters-long";

export async function signInAs(page: Page, request: APIRequestContext, who: "member" | "leader" | "admin" | "leaver" | "mxp" | "mcvp" | "newcomer" | "outgoing") {
  // Sign-ins are rate limited per address, so each test signs in from its own.
  await page.context().setExtraHTTPHeaders({ "x-real-ip": `e2e-${test.info().testId}` });
  await request.get(`${STUB}/__scenario?name=${who}`);
  await page.goto("/api/auth/start");
  await page.getByRole("button", { name: "Reject all" }).click();
}

// Personal pages and admin tools sit in the menu on your name at the foot of the sidebar.
export async function openAccount(page: Page, name: string) {
  await page.locator(".me-menu > summary").click();
  await page.getByRole("navigation", { name: "Account" }).getByRole("link", { name }).click();
}

export async function syncFromGis(request: APIRequestContext) {
  const sync = await request.get("/api/cron/nightly", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
  expect(sync.status()).toBe(200);
}

const FORMS_SECRET = "e2e-forms-webhook-secret";

export async function deliver(request: APIRequestContext, body: Record<string, unknown>) {
  const raw = JSON.stringify(body);
  const at = Math.floor(Date.now() / 1000);
  return request.post("/api/forms/applications", {
    data: raw,
    headers: {
      "content-type": "application/json",
      "x-aiesec-forms-timestamp": String(at),
      "x-aiesec-forms-signature": `v1=${createHmac("sha256", FORMS_SECRET).update(`${at}.${raw}`).digest("hex")}`,
    },
  });
}

export const application = (name: string, email: string) => ({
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

export async function expectAccessible(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response?.status(), `${path} failed`).toBeLessThan(500);
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const found = violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  expect(found).toEqual([]);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${path} scrolls sideways`).toBeLessThanOrEqual(page.viewportSize()!.width);
}
