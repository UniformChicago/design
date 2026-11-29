import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { CONTROL_EXAMPLES, example, openControls } from "../support/controls.mjs";
import { stickyHoverRules } from "../support/browser.mjs";

// The whole controls family, example by example: axe in both themes and in increased contrast, reflow at
// 200% and 400% zoom and right to left with no sideways scroll, no sticky hover, and a strict CSP.
const all = () =>
  CONTROL_EXAMPLES.map((name) => `<section aria-label="${name}">${example(name)}</section>`).join("");

for (const [label, html, media] of [
  ["light", 'lang="en" data-u-theme="light"', {}],
  ["dark", 'lang="en" data-u-theme="dark"', {}],
  ["light, increased contrast", 'lang="en" data-u-theme="light"', { contrast: "more" }],
  ["dark, increased contrast", 'lang="en" data-u-theme="dark"', { contrast: "more" }],
])
  test(`no axe violations: ${label}`, async ({ page }) => {
    await page.emulateMedia(media);
    await openControls(page, { body: all(), html });
    // Exercise the scripted states too: a filled search, an open combobox.
    await page.locator("#search-listings").fill("Lakeview");
    await page.locator("#combobox-area").fill("an");
    await expect(page.locator("#combobox-area-listbox [role='option']")).toHaveCount(2);
    await page.locator("#combobox-area").press("ArrowDown");
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });

for (const [zoom, width] of [
  ["200%", 640],
  ["400%", 320],
])
  for (const dir of ["ltr", "rtl"])
    test(`reflows at ${zoom} zoom (${width} CSS px), ${dir}, with nothing cut off`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openControls(page, { body: all(), html: `lang="en" dir="${dir}"` });
      await page.locator("#search-listings").fill("A long search for a street address in a far suburb");
      const overflow = await page.evaluate(() => {
        const out = [];
        const limit = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > limit)
          out.push(`page ${document.documentElement.scrollWidth}`);
        for (const el of document.querySelectorAll(
          "main button, main input, main select, main textarea, main label, main legend",
        ))
          if (el.getClientRects().length) {
            const r = el.getBoundingClientRect();
            if (r.left < -0.5 || r.right > limit + 0.5)
              out.push(`${el.tagName} ${el.id || el.textContent.trim().slice(0, 20)}`);
          }
        return out;
      });
      expect(overflow).toEqual([]);
    });

test("hover styles sit behind a hover query", async ({ page }) => {
  await openControls(page, { body: all() });
  expect(await page.evaluate(stickyHoverRules)).toEqual([]);
});

test("under a strict CSP the controls render, mount and run with no violation", async ({ page }) => {
  const violations = [];
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()));
  await page.route("**/controls-csp.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: {
        "content-security-policy":
          "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'",
      },
      body:
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/design.css">` +
        `<link rel="stylesheet" href="/dist/widgets.css"><script src="/dist/strings.js"></script><script src="/dist/format.js"></script>` +
        `<script src="/dist/interactions.js"></script><script src="/tests/fixtures/controls-mount.js"></script></head>` +
        `<body class="u-root"><main>${CONTROL_EXAMPLES.map(example)
          .join("")
          .replaceAll(/ style="[^"]*"/g, "")}</main></body></html>`,
    }),
  );
  await page.goto("/controls-csp.html");
  await expect(page.locator("[data-u-combobox]")).toHaveAttribute("data-u-ready", "");
  await page.locator("#combobox-area").fill("an");
  await expect(page.locator("#combobox-area-listbox [role='option']")).toHaveCount(2);
  await page.locator("#slider-demo").fill("30");
  await page.getByRole("button", { name: "Send offer" }).click();
  await expect(page.locator(".u-error-summary")).toBeVisible();
  expect(violations).toEqual([]);
});
