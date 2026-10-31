import { defineConfig, devices } from "@playwright/test";

// Ports are configurable so builds in separate worktrees can test at the same time:
// UNIFORM_TEST_PORT=4410 serves the repository on 4410 and the built docs site on 4411. Servers are
// never reused, so a stale server on the port fails loudly instead of serving old files.
const port = Number(process.env.UNIFORM_TEST_PORT || 4600);
process.env.UNIFORM_SITE_URL = `http://127.0.0.1:${port + 1}`;

// Script-off specs run only in the no-js project; unit tests run under node --test.
const withScripts = ["**/unit/**", "**/no-js/**", "**/visual/**"];

export default defineConfig({
  testDir: "tests",
  testIgnore: ["**/unit/**"],
  reporter: "list",
  // Half the cores locally: a full multi-engine run must not starve its own timing-sensitive specs.
  // UNIFORM_TEST_WORKERS overrides it (a number or a percentage).
  workers: process.env.UNIFORM_TEST_WORKERS
    ? /^\d+$/.test(process.env.UNIFORM_TEST_WORKERS)
      ? Number(process.env.UNIFORM_TEST_WORKERS)
      : process.env.UNIFORM_TEST_WORKERS
    : process.env.CI
      ? undefined
      : "50%",
  use: { baseURL: `http://127.0.0.1:${port}` },
  // Every spec runs on WebKit, desktop and iPhone, because iOS Safari is the primary audience.
  projects: [
    { name: "desktop", testIgnore: withScripts, use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testIgnore: withScripts, use: { ...devices["Pixel 7"] } },
    { name: "webkit", testIgnore: withScripts, use: { ...devices["Desktop Safari"] } },
    { name: "iphone", testIgnore: withScripts, use: { ...devices["iPhone 15"] } },
    // Firefox occasionally serves an empty or stale cached copy of a stylesheet to a Playground preview
    // frame (status 0, nothing transferred) while a fresh fetch of the same URL is correct. Two retries keep
    // that browser cache race from failing the run; Playwright still reports such a test as flaky.
    { name: "firefox", testIgnore: withScripts, use: { ...devices["Desktop Firefox"] }, retries: 2 },
    // The automated visual lints (tests/visual/): every page at 390, 768 and 1440 in both themes on Chromium,
    // plus the phone width on WebKit as an iPhone.
    { name: "visual", testMatch: "visual/**/*.spec.mjs", use: { ...devices["Desktop Chrome"] } },
    { name: "visual-iphone", testMatch: "visual/**/*.spec.mjs", use: { ...devices["iPhone 15"] } },
    // The no-JavaScript contract: every page and pattern keeps working with scripts off.
    {
      name: "no-js",
      testMatch: "no-js/**/*.spec.mjs",
      use: { ...devices["Desktop Chrome"], javaScriptEnabled: false },
    },
  ],
  webServer: [
    {
      command: `node scripts/serve.mjs ${port}`,
      url: `http://127.0.0.1:${port}/gallery/index.html`,
      reuseExistingServer: false,
    },
    {
      // The docs site exactly as deployed: built into _site/ and served from there.
      command: `node build/site.mjs && node scripts/serve.mjs ${port + 1} ../_site/`,
      url: `http://127.0.0.1:${port + 1}/`,
      reuseExistingServer: false, // always rebuild, so tests never see a stale _site/
    },
  ],
});
