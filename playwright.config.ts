import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // The stub sign-in server holds one scenario at a time.
  workers: 1,
  // The dev server compiles each page on its first visit.
  expect: { timeout: 10_000 },
  use: { baseURL: "http://localhost:3200", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "node e2e/stack.mts", url: "http://localhost:3200/", timeout: 180_000, reuseExistingServer: false },
});
