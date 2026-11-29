import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { example, openData, fitsWidth } from "../support/data.mjs";

// Stats: tabular headline numbers, a change that is a shape plus signed text plus a word, the four empty values,
// a loading state that keeps its words, and a grid that follows its own width.
const markup = example("stats");

for (const theme of ["dark", "light"])
  for (const contrast of ["", "more"])
    test(`stats: no axe violations in the ${theme} theme${contrast ? " with more contrast" : ""}`, async ({
      page,
    }) => {
      await openData(page, markup, { theme, contrast });
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    });

test("values are large and tabular; words in their place are body size", async ({ page }) => {
  await openData(page, markup);
  const value = await page
    .locator(".u-stat dd")
    .first()
    .evaluate((el) => {
      const css = getComputedStyle(el);
      return { numeric: css.fontVariantNumeric, size: parseFloat(css.fontSize) };
    });
  expect(value.numeric).toContain("tabular-nums");
  const words = await page
    .locator('.u-stat dd[data-u-state="not-applicable"]')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(words).toBeLessThan(value.size);
});

test("a change is a shape, signed text and a word, and the shape differs by direction", async ({ page }) => {
  await openData(page, markup);
  const up = page.locator('[data-u-trend="up"]');
  const down = page.locator('[data-u-trend="down"]');
  await expect(up).toContainText("+4.2%");
  await expect(down).toContainText("−3 days");
  expect(await up.locator(".u-sr").textContent()).toBe("Up ");
  expect(await down.locator(".u-sr").textContent()).toBe("Down ");
  const shape = (locator) => locator.evaluate((el) => getComputedStyle(el, "::before").clipPath);
  const [a, b] = [await shape(up), await shape(down)];
  expect(a).not.toBe("none");
  expect(b).not.toBe("none");
  expect(a).not.toBe(b);
  // A flat change has its own shape too.
  await openData(
    page,
    `<dl class="u-stats"><div class="u-stat"><dt>A</dt><dd>1</dd><dd class="u-stat__delta" data-u-trend="flat"><span><span class="u-sr">Unchanged </span>0%</span></dd></div></dl>`,
  );
  const flat = await page.locator('[data-u-trend="flat"]').evaluate((el) => {
    const css = getComputedStyle(el, "::before");
    return { h: parseFloat(css.height), w: parseFloat(css.width) };
  });
  expect(flat.h).toBeLessThan(flat.w);
});

test("the tone adds color to the text and never carries the direction alone", async ({ page }) => {
  await openData(page, markup);
  const toned = page.locator('.u-stat__delta[data-u-trend="up"]');
  const plain = page.locator('[data-u-trend="down"]');
  expect(await toned.evaluate((el) => getComputedStyle(el).color)).not.toBe(
    await plain.evaluate((el) => getComputedStyle(el).color),
  );
  // Remove the tone: the same cues remain.
  await toned.evaluate((el) => el.removeAttribute("data-u-tone"));
  await expect(toned).toContainText("+4.2%");
  expect(await toned.evaluate((el) => getComputedStyle(el, "::before").clipPath)).not.toBe("none");
});

test("the four empty values read as different words", async ({ page }) => {
  await openData(page, markup);
  const text = (state) => page.locator(`.u-stat dd[data-u-state="${state}"]`).textContent();
  const words = [
    await text("unknown"),
    await text("zero"),
    await text("not-applicable"),
    await text("withheld"),
  ];
  expect(new Set(words).size).toBe(4);
  // Unknown is plain visible words, muted, as UniformFormat writes it; not a dash with a hidden word.
  expect(words[0].trim()).toBe("Unknown");
  await expect(page.locator('.u-stat dd[data-u-state="unknown"] .u-sr')).toHaveCount(0);
  expect(words[1]).toContain("none");
  expect(words[2]).toContain("Not applicable");
  expect(words[3]).toContain("Withheld");
});

test("loading keeps the word in view, quieter, and is clean for axe", async ({ page }) => {
  await openData(page, markup);
  const value = page.locator('.u-stat[aria-busy="true"] dd');
  await expect(value).toHaveText("Loading");
  const colors = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.color = "var(--u-color-on-surface-muted)";
    document.body.append(probe);
    const muted = getComputedStyle(probe).color;
    probe.remove();
    return {
      muted,
      value: getComputedStyle(document.querySelector('.u-stat[aria-busy="true"] dd')).color,
    };
  });
  expect(colors.value).toBe(colors.muted);
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("the grid follows its own width", async ({ page }) => {
  const columns = (width) =>
    openData(page, `<div id="box" style="max-inline-size:${width}">${markup}</div>`).then(() =>
      page
        .locator("#box .u-stats")
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
    );
  await page.setViewportSize({ width: 1280, height: 900 });
  const wide = await columns("60rem");
  const narrow = await columns("12rem");
  expect(wide).toBeGreaterThan(narrow);
  expect(narrow).toBe(1);
  // --u-stat-min is the one override point.
  await openData(page, `<div id="box" style="max-inline-size:30rem">${markup}</div>`, {
    head: "<style>.wide{--u-stat-min:20rem}</style>",
  });
  const before = await page
    .locator("#box .u-stats")
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  await page.locator("#box .u-stats").evaluate((el) => el.classList.add("wide"));
  const after = await page
    .locator("#box .u-stats")
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(after).toBeLessThan(before);
});

test("320px, right-to-left and forced colors", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openData(page, markup, { dir: "rtl" });
  expect(await fitsWidth(page)).toBe(true);
  const [dt, dd] = await page
    .locator(".u-stat")
    .first()
    .evaluate((el) => [
      el.querySelector("dt").getBoundingClientRect().right,
      el.querySelector("dd").getBoundingClientRect().right,
    ]);
  expect(Math.abs(dt - dd)).toBeLessThan(2);
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  // The arrow is still a shape in forced colors.
  const forced = await page.locator('[data-u-trend="up"]').evaluate((el) => {
    const css = getComputedStyle(el, "::before");
    return { clip: css.clipPath, bg: css.backgroundColor };
  });
  expect(forced.clip).not.toBe("none");
  expect(forced.bg).not.toBe("rgba(0, 0, 0, 0)");
});

test("renders without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await openData(page, markup);
  await expect(page.locator(".u-stats")).toBeVisible();
  await context.close();
});
