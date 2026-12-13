import "dotenv/config"; // the account e2e tests talk to the same database as the server (DATABASE_URL)
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;

// E2E needs a migrated database. The demo seed (ENABLE_DEMO) provides the accounts and orders the specs use.
//   Local:  start Postgres, `npm run db:migrate`, then `npm run test:e2e` (starts `npm run dev` itself, or reuses a running one).
//   CI:     `npm run build` first; the suite then runs against `npm run start`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Production server by default: same as CI, no hot-reload noise. `E2E_DEV=1` uses `next dev` instead.
    command: process.env.E2E_DEV === "1" ? "npm run dev" : "npm run start",
    url: `${baseURL}/api/health`,
    // Set E2E_REUSE=1 to reuse a server you already started (it must run with ENABLE_DEMO=true).
    reuseExistingServer: process.env.E2E_REUSE === "1",
    timeout: 120_000,
    env: {
      // `next start` runs with NODE_ENV=production: allow demo data and plain-HTTP cookies for the test run only.
      ENABLE_DEMO: "true",
      ALLOW_DEMO_IN_PRODUCTION: "true",
      COOKIE_SECURE: "false",
      APP_URL: baseURL, // required in production mode (links in emails)
      EMAIL_TRANSPORT: "log", // do not send real emails during tests
    },
  },
});
