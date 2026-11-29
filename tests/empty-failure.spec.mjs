import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

// The empty state's failure variant: a failed request reads as a failure in words and in the danger role,
// stays readable in both modes and both contrast levels, and keeps a usable retry action.
const markup = readFileSync(new URL("../site/examples/empty.html", import.meta.url), "utf8");

const open = async (page, { theme, contrast }) => {
  await page.goto("/dist/vars.css");
  await page.setContent(
    `<!doctype html><html lang="en" data-u-theme="${theme}"${contrast ? ` data-u-contrast="${contrast}"` : ""}><head>` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root"><main>${markup}</main></body></html>`,
    { waitUntil: "load" },
  );
};

for (const theme of ["light", "dark"])
  for (const contrast of ["", "more"])
    test(`failure variant is accessible in ${theme}${contrast ? " at higher contrast" : ""}`, async ({
      page,
    }) => {
      await open(page, { theme, contrast });
      const results = await new AxeBuilder({ page }).include("main").analyze();
      expect(results.violations.map((v) => v.id)).toEqual([]);
    });

test("failure variant draws the danger role on its outline and heading, the plain one does not", async ({
  page,
}) => {
  await open(page, { theme: "light", contrast: "" });
  const colors = await page.evaluate(() => {
    const [plain, failure] = [...document.querySelectorAll(".u-empty")];
    const danger = (() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--u-color-danger)";
      document.body.append(probe);
      return getComputedStyle(probe).color;
    })();
    const read = (el) => ({
      border: getComputedStyle(el).borderTopColor,
      heading: getComputedStyle(el.querySelector(".u-heading")).color,
    });
    return { danger, plain: read(plain), failure: read(failure) };
  });
  expect(colors.failure.border).toBe(colors.danger);
  expect(colors.failure.heading).toBe(colors.danger);
  expect(colors.plain.border).not.toBe(colors.danger);
  expect(colors.plain.heading).not.toBe(colors.danger);
});

test("failure variant names what failed in words and offers a retry", async ({ page }) => {
  await open(page, { theme: "light", contrast: "" });
  const failure = page.locator(".u-empty--failure");
  await expect(failure.locator(".u-heading")).toHaveText(/could not be loaded/);
  await expect(failure.getByRole("button", { name: "Try again" })).toBeVisible();
});
