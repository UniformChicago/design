import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { SITE, allowClipboard } from "./support/browser.mjs";
import { ready, openColors, closeColors, openTech, openDev, setMode } from "./support/theme-builder.mjs";

// The web theme builder at /theme/: it solves in a Worker, previews with a constructed stylesheet and keeps
// every image and color on the device.
const URL = SITE + "/theme/";
const LOGO = new globalThis.URL("./fixtures/logo-two-colors.png", import.meta.url).pathname;
const AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const role = (page, stage = "light") =>
  page
    .locator(`#t-stage-${stage}`)
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--u-color-primary").trim());

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.__violations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
});

test("the page carries its own strict policy and no violation happens in a full session", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("worker-src 'self'");
  expect(csp).not.toMatch(/unsafe-|data:|blob:|https?:/);
  await openColors(page);
  await page.setInputFiles("#t-logo", LOGO);
  await page.locator(".t-candidate").first().click();
  await closeColors(page);
  await ready(page);
  await expect(page.locator("#t-download-css")).toHaveAttribute("href", /^blob:/);
  await openDev(page);
  await page.locator("#t-download-png").click({ trial: true });
  await setMode(page, "both");
  await openTech(page);
  await page.locator("#t-vision-select").selectOption("deuteranopia");
  expect(await page.evaluate(() => window.__violations)).toEqual([]);
});

test("picking a color updates the preview and the checks", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const before = await role(page);
  const checksBefore = await page.locator("#t-checks").innerHTML();
  await openColors(page);
  await page.locator("#t-primary-hex").fill("#8a1b4c");
  await ready(page);
  await expect.poll(() => role(page)).not.toBe(before);
  expect(await page.locator("#t-checks").innerHTML()).not.toBe(checksBefore);
  await expect(page.locator("#t-stage-light")).toHaveAttribute("data-u-brand", "draftline-realty");
  if (await page.locator("#t-bar-colors").isVisible()) {
    await expect(page.locator("#t-result")).toBeVisible();
  }
  await closeColors(page);
  await openTech(page);
  expect(await page.locator("#t-checks details.t-role").count()).toBeGreaterThan(10);
  await page.locator("#t-checks details.t-role").first().locator("summary").click();
  await expect(page.locator("#t-checks details.t-role").first().locator("tbody tr").first()).toBeVisible();
  // the native picker drives the same state
  await openColors(page);
  await page.locator("#t-primary-picker").fill("#224488");
  await expect(page.locator("#t-primary-hex")).toHaveValue("#224488");
  await expect.poll(() => page.evaluate(() => location.hash)).toContain("224488");
});

test("light, dark, more contrast, material and color-vision controls change the preview", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await setMode(page, "both");
  await expect(page.locator("#t-stage-dark")).toBeVisible();
  await setMode(page, "dark");
  await expect(page.locator("#t-stage-light")).toBeHidden();
  await openTech(page);
  await page.locator('input[name="t-contrast"][value="more"]').check();
  await expect(page.locator("#t-stage-dark")).toHaveAttribute("data-u-contrast", "more");
  // the material choice is one control under the previews, so neither preview carries it and both line up
  await expect(page.locator(".t-stage #t-material")).toHaveCount(0);
  await expect(page.locator("#t-material")).toBeVisible();
  await page.locator('#t-material label:has(input[value="glass"])').click();
  await ready(page);
  await expect(page.locator("#t-stage-dark .u-glass")).toHaveAttribute("data-u-material", "glass");
  await page.locator("#t-vision-select").selectOption("protanopia");
  await expect(page.locator("#t-vision")).toHaveAttribute("data-vision", "protanopia");
  expect(await page.locator("#t-vision").evaluate((el) => getComputedStyle(el).filter)).toContain(
    "t-protanopia",
  );
});

test("a logo or photo offers its colors as one-tap choices, on this device", async ({ page }) => {
  const requests = [];
  page.on("request", (r) => /^https?:/.test(r.url()) && !r.url().startsWith(SITE) && requests.push(r.url()));
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  await expect(page.locator("#t-logo-hint")).toContainText("Stays on your device");
  await page.setInputFiles("#t-logo", LOGO);
  const colors = page.locator(".t-candidate");
  await expect(colors).toHaveCount(2);
  expect(await colors.evaluateAll((els) => els.map((e) => e.dataset.color))).toEqual(["#1e50a0", "#c8402a"]);
  await colors.first().click();
  await expect(page.locator("#t-primary-hex")).toHaveValue("#1e50a0");
  await page.locator("#t-apply-to").selectOption("secondary");
  await colors.nth(1).click();
  await expect(page.locator("#t-secondary-hex")).toHaveValue("#c8402a");
  await page.locator("#t-apply-all").click();
  await expect(page.locator("#t-tertiary-hex")).toHaveValue(/^#[0-9a-f]{6}$/);
  expect(requests).toEqual([]);
});

test("a share link restores the inputs and the inputs update the link", async ({ page }) => {
  await page.goto(URL + "#1.harbor.1b6a8a..c8402a.6b7378.g");
  await ready(page);
  await openColors(page);
  await expect(page.locator("#t-name")).toHaveValue("Harbor");
  await expect(page.locator("#t-primary-hex")).toHaveValue("#1b6a8a");
  await expect(page.locator('.t-pick[data-slot="secondary"]')).toHaveAttribute("data-set", "false");
  await expect(page.locator("#t-secondary-hex")).toBeHidden();
  await expect(page.locator("#t-secondary-add")).toBeVisible();
  await expect(page.locator("#t-neutral-use")).toBeChecked();
  await expect(page.locator("#t-tertiary-hex")).toHaveValue("#c8402a");
  await expect(page.locator("#t-neutral-hex")).toHaveValue("#6b7378");
  await expect(page.locator('input[name="t-material"][value="glass"]')).toBeChecked();
  await expect(page.locator("#t-stage-light")).toHaveAttribute("data-u-brand", "harbor");
  await page.locator("#t-primary-hex").fill("#334455");
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#1.harbor.334455..c8402a.6b7378.g");
  // Opening the copied link in a new page gives the same inputs.
  const hash = await page.evaluate(() => location.hash);
  const other = await page.context().newPage();
  await other.goto(URL + hash);
  await ready(other);
  await openColors(other);
  await expect(other.locator("#t-primary-hex")).toHaveValue("#334455");
  await expect(other.locator("#t-name")).toHaveValue("Harbor");
});

test("a broken share link says so and starts from the sample", async ({ page }) => {
  await page.goto(URL + "#1.nope");
  await ready(page);
  await expect(page.locator("#t-notice")).toContainText("share link could not be read");
  await openColors(page);
  await expect(page.locator("#t-primary-hex")).toHaveValue("#1b6a8a");
});

test("copy link puts the address on the clipboard", async ({ page, context, browserName }) => {
  await allowClipboard(context, browserName);
  await page.goto(URL);
  await ready(page);
  await page.locator("#t-copy-link").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(await page.evaluate(() => location.href));
  await expect(page.locator("#t-status")).toContainText("Link copied");
});

test("the downloads are exactly what createTheme returns", async ({ page }) => {
  await page.goto(URL + "#1.harbor.1b6a8a.2f7d5b.c8402a..f");
  await ready(page);
  await expect(page.locator("#t-download-css")).toHaveAttribute("href", /^blob:/);
  await openDev(page);
  const expected = await page.evaluate(async () => {
    const { createTheme } = await import("/dist/theme.js");
    const { css, dtcg } = createTheme({
      name: "harbor",
      colors: { primary: "#1b6a8a", secondary: "#2f7d5b", tertiary: "#c8402a" },
      material: "frosted",
    });
    return { css, dtcg };
  });
  const read = async (selector) => {
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
    return {
      name: download.suggestedFilename(),
      text: readFileSync(await download.path(), "utf8"),
      path: await download.path(),
    };
  };
  const css = await read("#t-download-css");
  expect(css.name).toBe("harbor.css");
  expect(css.text).toBe(expected.css);
  const json = await read("#t-download-json");
  expect(json.name).toBe("brand-harbor.tokens.json");
  expect(JSON.parse(json.text)).toEqual(expected.dtcg);
  const png = await read("#t-download-png");
  const bytes = readFileSync(png.path);
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
  await expect(page.locator("#t-snippet")).toContainText('data-u-brand="harbor"');
  await expect(page.locator("#t-snippet")).toContainText("harbor.css");
});

test("solving runs in a Worker and typing is never blocked", async ({ page }) => {
  const workers = [];
  page.on("worker", (w) => workers.push(w.url()));
  await page.goto(URL);
  await ready(page);
  expect(workers.some((u) => /\/theme\/worker\.js/.test(u))).toBe(true);
  await page.evaluate(() => {
    window.__gap = 0;
    let last = performance.now();
    const tick = (now) => {
      window.__gap = Math.max(window.__gap, now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await openColors(page);
  await page.evaluate(() => (window.__gap = 0));
  const hex = page.locator("#t-primary-hex");
  await hex.click();
  for (const color of ["#112233", "#223344", "#334455", "#445566"]) {
    await hex.fill(color);
    await page.waitForTimeout(40);
  }
  await ready(page);
  await expect.poll(() => page.locator("#t-primary-hex").inputValue()).toBe("#445566");
  expect(await page.evaluate(() => window.__gap)).toBeLessThan(100);
});

test("errors read from the string catalog, next to the field and in a summary", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const text = (key) => page.evaluate((k) => globalThis.UniformStrings.catalog()[k], key);
  await openColors(page);
  // a bad color: inline on blur, summary on an action
  await page.locator("#t-primary-hex").fill("zzz");
  await page.locator("#t-primary-hex").blur();
  await expect(page.locator("#t-primary-error")).toHaveText(await text("theme.error.color"));
  await expect(page.locator("#t-primary-hex")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#t-download-css")).toHaveAttribute("aria-disabled", "true");
  await closeColors(page);
  await page.locator("#t-download-css").evaluate((el) => el.click()); // aria-disabled: the click raises the summary
  await expect(page.locator("#t-summary")).toBeVisible();
  await expect(page.locator("#t-summary")).toBeFocused();
  await expect(page.locator("#t-summary-title")).toHaveText(await text("theme.error.summary"));
  await page.locator("#t-summary-list a").click();
  await expect(page.locator("#t-primary-hex")).toBeFocused();
  expect(await page.evaluate(() => location.hash)).toMatch(/^#1\./); // the link did not replace the share link
  await page.locator("#t-primary-hex").fill("#1b6a8a");
  await ready(page);
  await expect(page.locator("#t-primary-error")).toBeHidden();
  // a name the engine refuses maps to a catalog message
  await page.locator("#t-name").fill("uniform");
  await expect(page.locator("#t-name-error")).toHaveText(await text("theme.error.shipped"), {
    timeout: 20_000,
  });
  // an adopter's own words win
  await page.evaluate(() =>
    globalThis.UniformStrings.add("en", { "theme.error.shipped": "Pick another name." }),
  );
  await page.locator("#t-name").fill("neutral");
  await expect(page.locator("#t-name-error")).toHaveText("Pick another name.", { timeout: 20_000 });
  await page.locator("#t-name").fill("123 Homes");
  await page.locator("#t-name").blur();
  await expect(page.locator("#t-name-error")).toHaveText(await text("theme.error.name"));
});

for (const scheme of ["light", "dark"])
  test(`axe passes in ${scheme}`, async ({ page }) => {
    await page.addInitScript((s) => localStorage.setItem("u-docs-theme", s), scheme);
    await page.goto(URL);
    await ready(page);
    await setMode(page, "both");
    await openTech(page);
    await openDev(page);
    await page.locator("#t-checks details.t-role").first().locator("summary").click();
    const results = await new AxeBuilder({ page }).setLegacyMode().withTags(AA).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    ).toEqual([]);
    await page.locator('input[name="t-contrast"][value="more"]').check();
    const more = await new AxeBuilder({ page }).setLegacyMode().withTags(AA).analyze();
    expect(more.violations.map((v) => v.id)).toEqual([]);
  });

test("the page never scrolls horizontally", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await setMode(page, "both");
  await openTech(page);
  await page.locator("#t-checks details.t-role").first().locator("summary").click();
  const [scroll, client] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(client);
});

test("every page links the theme builder from its resource footer", async ({ page }) => {
  await page.goto(SITE + "/");
  await expect(page.locator('.s-resource-footer a[href="./theme/"]')).toHaveText("Theme builder");
  await page.goto(SITE + "/components/");
  await expect(page.locator('.s-resource-footer a[href="../theme/"]')).toHaveText("Theme builder");
  await page.goto(URL);
  // The builder's own footer leaves its own page out and still offers the other destinations.
  await expect(page.locator(".s-resource-footer")).toBeVisible();
});
