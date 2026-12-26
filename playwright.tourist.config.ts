import { defineConfig } from "@playwright/test";
import ci from "./playwright.config";

// The walk of /probar-recorrido. It runs in .github/workflows/probar-recorrido.yml, with TOUR_SLUG.
export default defineConfig({
  ...ci,
  testMatch: "tourist.ts",
  // A finding has to happen twice.
  repeatEach: 2,
  workers: 3,
  globalTimeout: 25 * 60_000,
  reporter: "list",
  use: { ...ci.use, actionTimeout: 10_000, trace: "off", screenshot: "off" },
});
