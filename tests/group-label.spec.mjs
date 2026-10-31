import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// One quiet group label. Every name over a group of links or rows (the docs sidebar, the Playground picker)
// is a .u-group-label: sentence case, muted, no fill, no monospace. The checks read the computed style of
// every group label on every page that has one and fail when two differ, and when a monospace uppercase
// eyebrow is used as a group label again. The docs sidebar is one flat level of groups: no indented third tier.
const PAGES = ["/", "/components/", "/docs/empty/", "/playground/"];

// Runs in the page: the computed role of every visible group label.
function labels() {
  const probe = (el) => {
    const style = getComputedStyle(el);
    return {
      family: style.fontFamily,
      size: style.fontSize,
      weight: style.fontWeight,
      transform: style.textTransform,
      spacing: style.letterSpacing,
      color: style.color,
      fill: style.backgroundColor,
      text: el.textContent.trim(),
    };
  };
  return [...document.querySelectorAll(".u-group-label")]
    .filter((el) => el.getBoundingClientRect().width > 0)
    .map(probe);
}

for (const scheme of ["light", "dark"])
  test(`every group label computes the same font, size, weight, case and colour (${scheme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    const seen = [];
    for (const path of PAGES) {
      await page.goto(SITE + path);
      const found = await page.evaluate(labels);
      expect(found.length, `${path} has group labels`).toBeGreaterThan(1);
      seen.push(...found.map((l) => ({ ...l, path })));
    }
    const { text, path, ...first } = seen[0];
    for (const label of seen) {
      const { text: t, path: p, ...role } = label;
      expect(role, `${p}: "${t}" matches "${text}"`).toEqual(first);
    }
    expect(first.transform).toBe("none");
    expect(first.family).not.toMatch(/mono|Menlo/i);
    expect(first.fill).toBe("rgba(0, 0, 0, 0)");
    expect(first.weight).toBe("600");
  });

test("the sidebar is one flat level of named groups, and no nav or list uses an eyebrow as a group label", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${SITE}/components/`);
  const names = await page.locator(".s-side .u-group-label").allTextContents();
  expect(names).toEqual(
    expect.arrayContaining(["Foundations", "Actions", "Display", "Forms", "Overlays", "Media"]),
  );
  // Every group is a direct child of the nav; none sits inside another, and every label is a plain text line.
  await expect(page.locator(".s-side .s-navgroup .s-navgroup")).toHaveCount(0);
  await expect(page.locator(".s-side .s-subgroup, .s-side .s-navsub")).toHaveCount(0);
  const starts = await page
    .locator(".s-side .u-group-label")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  expect(new Set(starts).size).toBe(1);
  for (const path of PAGES) {
    await page.goto(SITE + path);
    await expect(page.locator(".s-side .u-eyebrow, .g-library .u-eyebrow, nav .u-eyebrow")).toHaveCount(0);
  }
});
