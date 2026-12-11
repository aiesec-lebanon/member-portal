import { type APIRequestContext, expect, test } from "@playwright/test";

const STUB = "http://127.0.0.1:4010";
const CRON_SECRET = "e2e-cron-secret-at-least-32-characters-long";

async function scenario(request: APIRequestContext, name: "member" | "outsider" | "cancel") {
  await request.get(`${STUB}/__scenario?name=${name}`);
}

const query = (url: string) => Object.fromEntries(new URL(url).searchParams);

test("signed-out visitors to the HR tool are sent to sign in", async ({ page }) => {
  await page.goto("/app/people?tab=history");
  expect(new URL(page.url()).pathname).toBe("/signin");
  expect(query(page.url())).toEqual({ returnTo: "/app/people?tab=history" });
});

test("a member signs in with AIESEC and gets a secure session", async ({ page, context, request }) => {
  await scenario(request, "member");
  await page.goto("/api/auth/start?returnTo=/app/people");

  expect(new URL(page.url()).pathname).toBe("/app/people");
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === "__Host-session")).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  expect(cookies.find((c) => c.name === "__Host-oauth")).toBeUndefined();
});

test("someone outside AIESEC in Lebanon is told why and gets no session", async ({ page, context, request }) => {
  await scenario(request, "outsider");
  await page.goto("/api/auth/start");

  expect(query(page.url())).toEqual({ error: "not_member" });
  expect((await context.cookies()).find((c) => c.name === "__Host-session")).toBeUndefined();
});

test("cancelling at AIESEC returns to sign in", async ({ page, request }) => {
  await scenario(request, "cancel");
  await page.goto("/api/auth/start");
  expect(query(page.url())).toEqual({ error: "cancelled" });
});

test("a callback that this browser did not start is refused", async ({ page }) => {
  await page.goto("/api/auth/callback?code=stolen&state=guess");
  expect(query(page.url())).toEqual({ error: "expired" });
});

test("the nightly job runs only with the cron secret", async ({ request }) => {
  expect((await request.get("/api/cron/nightly")).status()).toBe(401);
  const response = await request.get("/api/cron/nightly", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ ok: true, full: true, offices: 2 });
});

test("the sign-in page explains a refused sign-in", async ({ page }) => {
  await page.goto("/signin?error=not_member");
  await expect(page.getByRole("heading", { name: "Member portal" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("no position in AIESEC in Lebanon");
  await expect(page.getByRole("link", { name: "Sign in with AIESEC" })).toHaveAttribute("href", "/api/auth/start?returnTo=%2Fapp");
});

test("a member sees their home and can sign out", async ({ page, request }) => {
  await scenario(request, "member");
  await page.goto("/signin");
  await page.getByRole("button", { name: "Reject all" }).click();
  await page.getByRole("link", { name: "Sign in with AIESEC" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(", Test");
  await expect(page.getByRole("region", { name: "Your roles" })).toContainText("Team Member");
  await expect(page.getByRole("region", { name: "Your roles" })).toContainText("Aug 2026 to Jul 2027");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto("/app");
  expect(new URL(page.url()).pathname).toBe("/signin");
});
