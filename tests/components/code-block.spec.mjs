import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { openKitPage } from "../support/kit-page.mjs";

const markup = readFileSync(new URL("../../catalog/examples/code-block.html", import.meta.url), "utf8");
const page = (theme) =>
  `<!doctype html><html lang="en" data-u-theme="${theme}"><head><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root"><main>${markup}</main></body></html>`;

for (const theme of ["dark", "light"])
  test(`code-block: no axe violations in the ${theme} theme`, async ({ page: p }) => {
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
    await p.setContent(page(theme), { waitUntil: "load" });
    const { violations } = await new AxeBuilder({ page: p }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

test("code-block: renders without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const p = await context.newPage();
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await p.setContent(page("dark"), { waitUntil: "load" });
  await expect(p.locator(".u-code-block").first()).toBeVisible();
  await context.close();
});

test("code-block: copy is exact and permission failure opens and selects the source", async ({ page }) => {
  await openKitPage(page, {
    body: `<details><summary>HTML</summary>${markup}</details><p role="status" id="s-status"></p>`,
    stylesheets: ["design.css"],
    head: '<meta name="viewport" content="width=device-width,initial-scale=1">',
    scripts: ["behaviors/core.js", "behaviors/code-block.js"],
  });
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.copiedSource = text;
        },
      },
    });
    window.disposeCodeExample = UniformInteractions.mount(document);
  });
  await page.locator("summary").click();
  const button = page.locator("[data-u-copy]");
  await button.click();
  expect(await page.evaluate(() => window.copiedSource)).toBe(
    await page.locator("#code-example-html").textContent(),
  );
  await expect(button).toHaveAttribute("data-u-state", "copied");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error("denied");
    };
    document.execCommand = () => false;
  });
  await button.click();
  await expect(page.locator("#s-status")).toContainText("code is selected");
  expect(await page.evaluate(() => getSelection().toString())).toBe(
    await page.locator("#code-example-html").textContent(),
  );
  await page.evaluate(() => window.disposeCodeExample());
  await expect(button).toBeHidden();
});

test("code-block: long commands scroll within a narrow RTL container without page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openKitPage(page, {
    body: `<div dir="rtl"><div class="u-code-block u-code-block--command"><div class="u-code-block__bar">sh</div><pre tabindex="0" aria-label="Long command"><code>${"node example.mjs --source=example ".repeat(15)}</code></pre></div></div>`,
    stylesheets: ["design.css"],
    head: '<meta name="viewport" content="width=device-width,initial-scale=1">',
    scripts: [],
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const pre = page.locator("pre");
  expect(await pre.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  await pre.focus();
  await expect(pre).toBeFocused();
});
