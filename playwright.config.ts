import { defineConfig, devices } from "@playwright/test";

const BASE_URL = "http://localhost:4310";
const PHONE_VIEWPORT = { width: 390, height: 844 };

// Needs a build that includes the draft tours: any one without VERCEL_ENV=production.
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  globalTimeout: 8 * 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["github"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: BASE_URL,
    locale: "es-AR",
    permissions: ["geolocation"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: PHONE_VIEWPORT } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: PHONE_VIEWPORT } },
  ],
  webServer: {
    command: "pnpm start",
    url: BASE_URL,
    reuseExistingServer: false,
    stdout: "pipe",
  },
});
