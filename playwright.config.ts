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
    // Nobody listens there, so nothing leaves this machine, like the map tiles. `context.route` does
    // not work for that: in WebKit it loses the requests that go through a service worker.
    proxy: { server: "http://127.0.0.1:9", bypass: "localhost" },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: PHONE_VIEWPORT,
        // Each audio element waits for its own tap, like in iOS. By default, any tap on the site is
        // enough and the unlock in Empezar would not be tested.
        launchOptions: { args: ["--autoplay-policy=user-gesture-required"] },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: PHONE_VIEWPORT } },
  ],
  webServer: {
    command: "pnpm start",
    url: BASE_URL,
    reuseExistingServer: false,
    stdout: "pipe",
  },
});
