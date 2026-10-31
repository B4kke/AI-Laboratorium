import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  expect: { timeout: 10_000 },
  fullyParallel: true,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 5"] },
    },
  ],
  reporter: process.env.CI === "true" ? "github" : "list",
  retries: process.env.CI === "true" ? 2 : 0,
  testDir: "./e2e",
  timeout: 45_000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm --filter @ai-lab/web dev --hostname 127.0.0.1",
    // E2E kjører i åpen lokal modus uten Postgres. Produksjon/preview beholder
    // secrets fra miljøet.
    env: {
      DATABASE_URL: "",
    },
    reuseExistingServer: process.env.CI !== "true",
    timeout: 120_000,
    url: "http://127.0.0.1:3000",
  },
  // Unngå at parallelle browser-kontekster overskrider API-ets kataloggrense.
  workers: 1,
});
