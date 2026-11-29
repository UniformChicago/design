import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const markup = readFileSync(new URL("../../catalog/examples/icon.html", import.meta.url), "utf8").replaceAll(
  "/design/icons.svg",
  "/dist/icons.svg",
);
const page = (theme) =>
  `<!doctype html><html lang="en" data-u-theme="${theme}"><head><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root"><main>${markup}</main></body></html>`;

for (const theme of ["dark", "light"])
  test(`icon: no axe violations in the ${theme} theme`, async ({ page: p }) => {
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
    await p.setContent(page(theme), { waitUntil: "load" });
    const { violations } = await new AxeBuilder({ page: p }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

test("icon: renders without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const p = await context.newPage();
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await p.setContent(page("dark"), { waitUntil: "load" });
  await expect(p.locator(".u-icon").first()).toBeVisible();
  await context.close();
});
