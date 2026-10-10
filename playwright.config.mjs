import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testIgnore: "**/unit/**",
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4400" },
  // Every spec runs on WebKit, desktop and iPhone, because iOS Safari is the primary audience.
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    // Firefox occasionally serves an empty or stale cached copy of a stylesheet to a Playground preview
    // frame (status 0, nothing transferred) while a fresh fetch of the same URL is correct. One retry keeps
    // that browser cache race from failing the run; Playwright still reports such a test as flaky.
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, retries: 1 },
  ],
  webServer: [
    {
      command: "node scripts/serve.mjs 4400",
      url: "http://127.0.0.1:4400/gallery/index.html",
      reuseExistingServer: !process.env.CI,
    },
    {
      // The docs site exactly as deployed: built into _site/ and served from there.
      command: "node build/site.mjs && node scripts/serve.mjs 4401 ../_site/",
      url: "http://127.0.0.1:4401/",
      reuseExistingServer: false, // always rebuild, so tests never see a stale _site/
    },
  ],
});
