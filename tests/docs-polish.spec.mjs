import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import { readPng } from "./support/png.mjs";

// Docs-site polish the founder reported: token previews, clipped example frames, quiet detail buttons,
// the calculator table on a phone, and the checklist's progress label and spacing.
const THEMES = ["dark", "light"];
const setTheme = (page, theme) =>
  page.evaluate((t) => document.documentElement.setAttribute("data-u-theme", t), theme);

// Share of pixels that differ between two same-size screenshots.
const changed = (a, b) => {
  const [pa, pb] = [readPng(a), readPng(b)];
  expect([pa.width, pa.height]).toEqual([pb.width, pb.height]);
  let n = 0;
  for (let y = 0; y < pa.height; y++)
    for (let x = 0; x < pa.width; x++) {
      const [u, v] = [pa.pixel(x, y), pb.pixel(x, y)];
      if (Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) + Math.abs(u[2] - v[2]) > 0.03) n++;
    }
  return n / (pa.width * pa.height);
};

for (const theme of THEMES) {
  test(`token table (${theme}): every row's preview paints something distinct from the page`, async ({
    page,
  }) => {
    await page.goto(`${SITE}/#theme`);
    await setTheme(page, theme);
    await page.locator("#theme .s-fold > summary").click();
    const rows = page.locator("#theme .s-theme-table tbody tr");
    expect(await rows.count()).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < (await rows.count()); i++) {
      const preview = rows.nth(i).locator(".s-pv");
      const name = await rows.nth(i).locator("code").first().textContent();
      await preview.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const box = await preview.boundingBox();
      expect(box.width, name).toBeGreaterThan(40);
      expect(box.height, name).toBeGreaterThan(20);
      // The same region with the preview hidden is the page behind it.
      const shown = await page.screenshot({ clip: box });
      await preview.evaluate((el) => (el.style.visibility = "hidden")); // CSSOM, test only
      const hidden = await page.screenshot({ clip: box });
      await preview.evaluate((el) => (el.style.visibility = ""));
      expect(changed(shown, hidden), `${name} paints over the page`).toBeGreaterThan(0.2);
    }
  });

  test(`token table (${theme}): a state layer reads as a layer over its sample surface`, async ({ page }) => {
    await page.goto(`${SITE}/#theme`);
    await setTheme(page, theme);
    await page.locator("#theme .s-fold > summary").click();
    for (const name of ["hover-layer", "pressed-layer", "hover-opacity", "pressed-opacity"]) {
      const preview = page.locator(`#theme .s-pv:has(.s-pv__over--state-${name})`);
      await preview.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const png = readPng(await page.screenshot({ clip: await preview.boundingBox() }));
      // Left half is the bare sample surface, right half carries the layer; compare a point of each in the
      // solid (top) band.
      const y = Math.floor(png.height * 0.25);
      const [left, right] = [
        png.pixel(Math.floor(png.width * 0.25), y),
        png.pixel(Math.floor(png.width * 0.75), y),
      ];
      const distance =
        Math.abs(left[0] - right[0]) + Math.abs(left[1] - right[1]) + Math.abs(left[2] - right[2]);
      expect(distance, name).toBeGreaterThan(0.02);
    }
  });
}

for (const width of [390, 1280]) {
  test(`docs examples at ${width}px: no example's content is clipped by its frame`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(SITE + "/");
    const clipped = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll(".s-example").forEach((example, i) => {
        const preview = example.querySelector(".s-preview");
        const label = example.closest("section")?.id + "#" + i;
        for (const frame of [example, preview])
          if (frame.scrollHeight > frame.clientHeight + 1) out.push(`${label}: frame scrolls`);
        const frameBox = preview.getBoundingClientRect();
        for (const el of preview.querySelectorAll("*")) {
          const style = getComputedStyle(el);
          if (style.display === "none" || style.position === "fixed" || el.closest("dialog:not([open])"))
            continue;
          // Content inside a scroll container may extend past it; the container itself must fit.
          let contained = false;
          for (let p = el.parentElement; p && p !== preview; p = p.parentElement)
            if (getComputedStyle(p).overflow !== "visible") contained = true;
          if (contained) continue;
          const box = el.getBoundingClientRect();
          if (box.width && box.height && box.bottom > frameBox.bottom + 1)
            out.push(`${label}: <${el.localName} class="${el.className}"> ends below the frame`);
        }
      });
      return out;
    });
    expect(clipped).toEqual([]);
  });
}

test("docs examples: every card in the task list keeps its full border, so the last one is not cut off", async ({
  page,
}) => {
  await page.goto(SITE + "/#activity");
  const widths = await page.$$eval("#activity .s-preview .u-task-list li", (items) =>
    items.map((li) => {
      const s = getComputedStyle(li);
      return [s.borderTopWidth, s.borderBottomWidth, s.borderLeftWidth, s.borderRightWidth];
    }),
  );
  expect(widths.length).toBeGreaterThan(1);
  for (const w of widths) expect(w.map(parseFloat).every((v) => v >= 1)).toBe(true);
});

test("detail buttons in a table are quiet: no border at rest, a drawn 20px icon, a touch-size target", async ({
  page,
}) => {
  await page.goto("/workflows/workspace.html");
  const buttons = page.locator("table .u-table__detail");
  await expect(buttons.first()).toBeVisible();
  for (let i = 0; i < (await buttons.count()); i++) {
    const info = await buttons.nth(i).evaluate((el) => {
      const s = getComputedStyle(el);
      const svg = el.querySelector("svg").getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return {
        border: s.borderTopColor,
        background: s.backgroundColor,
        icon: [svg.width, svg.height],
        box: [box.width, box.height],
        coarse: matchMedia("(any-pointer: coarse)").matches,
        iconClass: el.querySelector("svg").classList.contains("u-icon--20"),
      };
    });
    expect(info.border).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(info.background).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(info.icon).toEqual([20, 20]);
    expect(info.iconClass).toBe(true);
    expect(Math.min(...info.box)).toBeGreaterThanOrEqual(info.coarse ? 44 : 32);
  }
  // Hover and focus still show: the hover layer fills the button.
  const first = buttons.first();
  await first.hover();
  const hover = await first.evaluate((el) => getComputedStyle(el).backgroundColor);
  if (await page.evaluate(() => matchMedia("(any-hover: hover)").matches))
    expect(hover).not.toMatch(/rgba\(0, 0, 0, 0\)/);
});

for (const width of [390, 320]) {
  test(`calculator breakdown at ${width}px: stacked, no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/workflows/calculator.html");
    const table = page.locator(".u-calculator__breakdown .u-table");
    await expect(table).toHaveClass(/u-table--stack/);
    const m = await page.evaluate(() => {
      const wrap = document.querySelector(".u-calculator__breakdown .u-table");
      const cell = wrap.querySelector('td[data-u-cell="assumption"]');
      return {
        page: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
        wrap: [wrap.scrollWidth, wrap.clientWidth],
        stacked: getComputedStyle(cell.closest("tr")).display === "block",
        label: getComputedStyle(cell, "::before").content,
      };
    });
    expect(m.page[0]).toBeLessThanOrEqual(m.page[1]);
    expect(m.wrap[0]).toBeLessThanOrEqual(m.wrap[1]);
    expect(m.stacked).toBe(true);
    expect(m.label).toContain("Assumption");
    // Explicit roles survive the block layout.
    await expect(table.locator('[role="columnheader"]')).toHaveCount(3);
    await expect(table.locator('[role="rowheader"]')).toHaveCount(5);
  });
}

test("checklist progress: a label line says how many are done, with room around the bar", async ({
  page,
}) => {
  await page.goto("/workflows/dashboard.html");
  const label = page.locator("#task-progress");
  const meter = page.locator("#tasks progress");
  const list = page.locator("#tasks .u-task-list");
  await expect(label).toHaveText("1 of 3 done");
  const gaps = async () => {
    const [l, m, t] = await Promise.all([label, meter, list].map((x) => x.boundingBox()));
    return [m.y - (l.y + l.height), t.y - (m.y + m.height)];
  };
  const [above, below] = await gaps();
  expect(above).toBeGreaterThanOrEqual(4);
  expect(below).toBeGreaterThanOrEqual(12);
  await expect(meter).toHaveAccessibleName("1 of 3 done");
  await page.locator("[data-task]").nth(1).check();
  await expect(label).toHaveText("2 of 3 done");
});

test("docs progress example: the bar keeps a gap above the checks that follow it", async ({ page }) => {
  await page.goto(SITE + "/#progress");
  const [meter, check] = await Promise.all(
    ["#progress .u-meter", "#progress .u-check"].map((s) => page.locator(s).first().boundingBox()),
  );
  expect(check.y - (meter.y + meter.height)).toBeGreaterThanOrEqual(12);
});
