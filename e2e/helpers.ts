import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

const STUB = "http://127.0.0.1:4010";
export const CRON_SECRET = "e2e-cron-secret-at-least-32-characters-long";

export async function signInAs(page: Page, request: APIRequestContext, who: "member" | "leader" | "admin" | "leaver" | "mxp" | "mcvp") {
  // Sign-ins are rate limited per address, so each test signs in from its own.
  await page.context().setExtraHTTPHeaders({ "x-real-ip": `e2e-${test.info().testId}` });
  await request.get(`${STUB}/__scenario?name=${who}`);
  await page.goto("/api/auth/start");
  await page.getByRole("button", { name: "Reject all" }).click();
}

export async function syncFromGis(request: APIRequestContext) {
  const sync = await request.get("/api/cron/nightly", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
  expect(sync.status()).toBe(200);
}
