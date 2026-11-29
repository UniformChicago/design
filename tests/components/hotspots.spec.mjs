import { test, expect } from "@playwright/test";
import { example, openMedia } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";
import { tabKey } from "../support/browser.mjs";

// Image hotspots: a numbered marker per point at its percent position, named by its label, opening the
// point's detail beside it inside the plan; Escape and the close button return focus to the marker; the
// legend stays and marks the open point; points never mirror; markers are 44px targets on coarse pointers.
const markup = example("hotspots");
const marker = (page, n) => page.locator(".u-hotspots__marker").nth(n);
const card = (page) => page.locator(".u-hotspots__card");

eachBundle(["hotspots", "popover"], () => {
  test("each point gets a numbered marker at its position, named by its label", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await openMedia(page, markup);
    await expect(page.locator(".u-hotspots__marker")).toHaveCount(5);
    await expect(page.getByRole("button", { name: "Kitchen, point 2" })).toHaveText("2");
    const media = await page.locator(".u-hotspots__media img").boundingBox();
    const centre = await marker(page, 0).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    expect(Math.abs(centre.x - (media.x + media.width * 0.3))).toBeLessThan(2);
    expect(Math.abs(centre.y - (media.y + media.height * 0.33))).toBeLessThan(2);
    await expect(page.locator(".u-hotspots")).toHaveAttribute("data-u-ready", "");
  });

  test("a marker opens its detail beside it; Escape closes it and focus stays on the marker", async ({
    page,
  }) => {
    await openMedia(page, markup);
    const kitchen = marker(page, 1);
    await kitchen.click();
    await expect(kitchen).toHaveAttribute("aria-expanded", "true");
    await expect(card(page)).toBeVisible();
    await expect(card(page).locator(".u-hotspots__label")).toHaveText("Kitchen");
    await expect(card(page)).toContainText("Island with seating for three");
    await expect(page.locator(".u-hotspots__item").nth(1)).toHaveAttribute("aria-current", "true");
    // The card comes right after its marker, so Tab goes into it.
    expect(await kitchen.evaluate((el) => el.nextElementSibling.className)).toBe("u-hotspots__card");
    const media = await page.locator(".u-hotspots__media").boundingBox();
    const box = await card(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(media.x);
    expect(box.x + box.width).toBeLessThanOrEqual(media.x + media.width + 0.5);
    await page.keyboard.press("Escape");
    await expect(card(page)).toBeHidden();
    await expect(kitchen).toBeFocused();
    await expect(kitchen).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".u-hotspots__item").nth(1)).not.toHaveAttribute("aria-current", /.*/);
  });

  test("the close button and a press outside close it; another marker switches", async ({ page }) => {
    await openMedia(page, markup);
    await marker(page, 0).click();
    // On a small plan the open card may cover another marker, so switch from the keyboard.
    await marker(page, 2).focus();
    await page.keyboard.press("Enter");
    await expect(marker(page, 0)).toHaveAttribute("aria-expanded", "false");
    await expect(card(page).locator(".u-hotspots__label")).toHaveText("Bathroom");
    await page.getByRole("button", { name: "Close" }).click();
    await expect(card(page)).toBeHidden();
    await expect(marker(page, 2)).toBeFocused();
    await marker(page, 3).click();
    await expect(card(page)).toBeVisible();
    await page.locator(".u-hotspots__list").click({ position: { x: 2, y: 2 } });
    await expect(card(page)).toBeHidden();
  });

  test("keyboard: Tab reaches each marker in order, Enter opens", async ({ page, browserName }) => {
    await openMedia(page, markup);
    await page.keyboard.press(tabKey(browserName));
    await expect(marker(page, 0)).toBeFocused();
    expect(await marker(page, 0).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    await page.keyboard.press(tabKey(browserName));
    await expect(marker(page, 1)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(card(page)).toBeVisible();
  });

  test("points written out of order are numbered, tabbed and listed in visual order, and dispose restores the list", async ({
    page,
  }) => {
    const plan = `<figure class="u-hotspots" data-u-hotspots><div class="u-hotspots__media"><img src="/brand/none.png" alt="Plan" width="400" height="300"></div><ol class="u-hotspots__list">
      <li class="u-hotspots__item" data-u-x="80" data-u-y="80"><span class="u-hotspots__label">Low right</span></li>
      <li class="u-hotspots__item" data-u-x="70" data-u-y="12"><span class="u-hotspots__label">Top right</span></li>
      <li class="u-hotspots__item" data-u-x="20" data-u-y="15"><span class="u-hotspots__label">Top left</span></li>
    </ol></figure>`;
    await openMedia(page, plan);
    const names = () =>
      page
        .locator(".u-hotspots__marker")
        .evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
    expect(await names()).toEqual(["Top left, point 1", "Top right, point 2", "Low right, point 3"]);
    const legend = () =>
      page.locator(".u-hotspots__label").evaluateAll((all) => all.map((el) => el.textContent));
    expect(await legend()).toEqual(["Top left", "Top right", "Low right"]);
    await page.evaluate(() => window.__dispose());
    expect(await legend()).toEqual(["Low right", "Top right", "Top left"]);
  });

  test("a point near the bottom of a small plan opens its card above it", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openMedia(page, markup);
    await marker(page, 4).click();
    const m = await marker(page, 4).boundingBox();
    const c = await card(page).boundingBox();
    expect(c.y + c.height).toBeLessThanOrEqual(m.y);
  });

  test("the open card follows its marker when the plan's container changes size", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    const head = "<style>#box{inline-size:800px}#box.narrow{inline-size:420px}</style>";
    await openMedia(page, `<div id="box">${markup}</div>`, { head });
    await marker(page, 1).click();
    await expect(card(page)).toBeVisible();
    const placed = async () => {
      const media = await page.locator(".u-hotspots__media").boundingBox();
      const m = await marker(page, 1).boundingBox();
      const c = await card(page).boundingBox();
      const point = m.y + m.height / 2;
      return {
        inside: c.x >= media.x - 0.5 && c.x + c.width <= media.x + media.width + 0.5,
        beside: Math.min(Math.abs(c.y - point), Math.abs(c.y + c.height - point)) <= 30,
      };
    };
    expect(await placed()).toEqual({ inside: true, beside: true });
    // Only the container narrows; the window keeps its size, so a window resize listener would miss it.
    await page.locator("#box").evaluate((box) => box.classList.add("narrow"));
    await expect.poll(placed).toEqual({ inside: true, beside: true });
  });

  test("points do not mirror in right to left", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    const xs = [];
    for (const dir of ["ltr", "rtl"]) {
      await openMedia(page, markup, { dir });
      xs.push(Math.round((await marker(page, 0).boundingBox()).x));
    }
    expect(xs[0]).toBe(xs[1]);
  });

  test("labels come from the string catalog, numbers through Intl", async ({ page }) => {
    await openMedia(page, markup, { options: { strings: { "hotspots.marker": "{number}. {label}" } } });
    await expect(page.getByRole("button", { name: "1. Living room" })).toHaveCount(1);
  });

  test("points with no or out-of-range positions get no marker; dispose removes markers", async ({
    page,
  }) => {
    const odd = markup.replace('data-u-x="70"', 'data-u-x="140"').replace('data-u-y="74"', "");
    await openMedia(page, odd);
    await expect(page.locator(".u-hotspots__marker")).toHaveCount(3);
    await page.evaluate(() => window.__dispose());
    await expect(page.locator(".u-hotspots__marker, .u-hotspots__card")).toHaveCount(0);
    await expect(page.locator(".u-hotspots__item")).toHaveCount(5);
  });
});

test("markers are 44px targets on a coarse pointer, 28px discs", async ({ page }, info) => {
  test.skip(!info.project.use.hasTouch, "coarse pointer projects");
  await openMedia(page, markup);
  const m = await marker(page, 0).evaluate((el) => ({
    disc: el.getBoundingClientRect().width,
    hit: parseFloat(getComputedStyle(el, "::before").width),
  }));
  expect(m.disc).toBe(28);
  expect(m.hit).toBeGreaterThanOrEqual(44);
});

test("long labels and details wrap in the legend and the card", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const long = markup.replace(
    "Island with seating for three; gas range",
    "Island with seating for three, a gas range, a second oven and a walk-in pantry beside the dining nook",
  );
  await openMedia(page, long);
  await marker(page, 1).click();
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(fits).toBe(true);
});

for (const width of [320, 390]) {
  test(`whole floor plan fits at ${width}px without losing its hotspots`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openMedia(page, markup);
    const plan = page.locator(".u-hotspots");
    const image = plan.locator(".u-hotspots__media img");
    const bounds = await plan.boundingBox(),
      picture = await image.boundingBox();
    expect(picture.width).toBeLessThanOrEqual(bounds.width);
    expect(picture.x + picture.width).toBeLessThanOrEqual(width);
    await expect(plan.locator(".u-hotspots__marker")).toHaveCount(5);
  });
}
