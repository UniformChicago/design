import { test, expect } from "@playwright/test";
import { example, openMedia } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Tour embed: nothing from the tour loads until it is started; a plain click swaps in a titled iframe in the
// same box and moves focus into it, while loading the poster stays with a status line; offline it says so and
// loads nothing; only http(s) embed URLs load; a modified click is the browser's; the box keeps its ratio.
const markup = example("tour");
const TOUR = "/gallery/img/sample_tour.html";

eachBundle(["tour"], () => {
  test("nothing from the tour loads until it is started", async ({ page }) => {
    const requests = [];
    page.on("request", (r) => requests.push(new URL(r.url()).pathname));
    await openMedia(page, markup);
    await page.waitForTimeout(300);
    expect(requests).not.toContain(TOUR);
    await expect(page.locator(".u-tour iframe")).toHaveCount(0);
    await expect(page.locator(".u-tour")).toHaveAttribute("data-u-ready", "");
  });

  test("starting it loads a titled iframe in the same box and moves focus into it", async ({ page }) => {
    await openMedia(page, markup);
    const frame = page.locator(".u-tour__frame");
    const before = await frame.boundingBox();
    const loaded = page.evaluate(
      () =>
        new Promise((resolve) =>
          document.addEventListener("uniform:tour-load", (e) => resolve(e.detail.src)),
        ),
    );
    await page.getByRole("link", { name: "Start the walkthrough" }).click();
    const iframe = page.locator(".u-tour iframe");
    await expect(iframe).toHaveAttribute("title", "Sample walkthrough of the house");
    await expect(iframe).toBeFocused();
    expect(await loaded).toContain(TOUR);
    await expect(page.locator(".u-tour")).not.toHaveAttribute("data-u-state", /.*/);
    await expect(page.locator(".u-tour__load")).toBeHidden();
    const after = await frame.boundingBox();
    expect(after.height).toBeCloseTo(before.height, 0);
    const box = await iframe.boundingBox();
    expect(box.width).toBeCloseTo(after.width - 2, 0);
    // The plain link to the tour stays in the note.
    await expect(page.getByRole("link", { name: "Open it on its own page" })).toBeVisible();
  });

  test("while it loads the poster stays and a status line says so", async ({ page }) => {
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await page.route(`**${TOUR}`, async (route) => {
      await gate;
      await route.continue();
    });
    await openMedia(page, markup);
    await page.locator(".u-tour__load").click();
    await expect(page.locator(".u-tour")).toHaveAttribute("data-u-state", "loading");
    await expect(page.locator(".u-tour__status")).toHaveText("Loading the tour…");
    await expect(page.locator(".u-tour__status")).toHaveAttribute("role", "status");
    await expect(page.locator(".u-tour__poster")).toBeVisible();
    expect(await page.locator(".u-tour iframe").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
    release();
    await expect(page.locator(".u-tour__status")).toHaveText("");
  });

  test("offline it loads nothing and says so; back online the message goes", async ({ page, context }) => {
    await openMedia(page, markup);
    await context.setOffline(true);
    await page.locator(".u-tour__load").click();
    await expect(page.locator(".u-tour")).toHaveAttribute("data-u-state", "offline");
    await expect(page.locator(".u-tour__status")).toContainText("You are offline");
    await expect(page.locator(".u-tour iframe")).toHaveCount(0);
    await context.setOffline(false);
    await expect(page.locator(".u-tour")).not.toHaveAttribute("data-u-state", /.*/);
  });

  test("only http and https embed URLs load", async ({ page }) => {
    await openMedia(page, markup.replace('data-u-tour="/gallery', 'data-u-tour="javascript:alert(1)//'));
    await expect(page.locator(".u-tour")).not.toHaveAttribute("data-u-ready", /.*/);
    await expect(page.locator(".u-tour__status")).toHaveCount(0);
  });

  test("strings can be replaced", async ({ page }) => {
    await page.route(`**${TOUR}`, () => {});
    await openMedia(page, markup, { options: { strings: { "tour.loading": "Wird geladen…" } } });
    await page.locator(".u-tour__load").click();
    await expect(page.locator(".u-tour__status")).toHaveText("Wird geladen…");
  });

  test("dispose removes the frame and brings the poster link back", async ({ page }) => {
    await openMedia(page, markup);
    await page.locator(".u-tour__load").click();
    await expect(page.locator(".u-tour iframe")).toHaveCount(1);
    await page.evaluate(() => window.__dispose());
    await expect(page.locator(".u-tour iframe, .u-tour__status")).toHaveCount(0);
    await expect(page.locator(".u-tour__load")).toBeVisible();
  });
});

test("the box keeps its ratio, and --u-tour-ratio changes it", async ({ page }) => {
  await openMedia(page, markup);
  const ratio = () =>
    page
      .locator(".u-tour__frame")
      .evaluate((el) => el.getBoundingClientRect().width / el.getBoundingClientRect().height);
  expect(await ratio()).toBeCloseTo(16 / 9, 1);
  await openMedia(page, markup, { head: "<style>.u-tour{--u-tour-ratio:4 / 3}</style>" });
  expect(await ratio()).toBeCloseTo(4 / 3, 1);
});

test("the start control is a coarse target and the play icon mirrors in right to left", async ({ page }) => {
  await openMedia(page, markup, { dir: "rtl" });
  const label = await page.locator(".u-tour__label").boundingBox();
  expect(label.height).toBeGreaterThanOrEqual(44);
  expect(await page.locator(".u-tour__play svg").evaluate((svg) => getComputedStyle(svg).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
});
