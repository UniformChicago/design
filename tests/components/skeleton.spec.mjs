import { test, expect } from "@playwright/test";
import { example, openKit, axe } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Skeleton and loading timing on a mocked clock, with fast and slow work: aria-busy at once, nothing shown
// for a fast answer, the indicator after 400 ms, one status message, a skeleton gone the moment the work
// settles, a progress bar kept at least 500 ms once shown, and reduced motion.
const region = `<section id="r" aria-labelledby="t"><h3 id="t">Activity</h3><p role="status" id="s"></p>
  <div data-u-loading hidden id="sk"><div class="u-skeleton u-skeleton--text"><span></span><span></span></div></div>
  <div class="u-progress" role="progressbar" aria-label="Loading activity" data-u-loading hidden id="bar"><span></span></div>
</section>`;

// Starts loading(region, work) where work settles when the test says; returns nothing.
const start = (page, { indicator = "#sk", fail = false } = {}) =>
  page.evaluate(
    ([indicator, fail]) => {
      globalThis.result = undefined;
      const work = new Promise(
        (resolve, reject) => (globalThis.settle = () => (fail ? reject(new Error("x")) : resolve("value"))),
      );
      UniformInteractions.loading(document.getElementById("r"), work, {
        indicator: document.querySelector(indicator),
      }).then(
        (value) => (globalThis.result = value),
        (error) => (globalThis.result = `error ${error.message}`),
      );
    },
    [indicator, fail],
  );
const state = (page) =>
  page.evaluate(() => ({
    busy: document.getElementById("r").getAttribute("aria-busy"),
    skeleton: !document.getElementById("sk").hidden,
    bar: !document.getElementById("bar").hidden,
    status: document.getElementById("s").textContent,
    result: globalThis.result,
  }));

// Each test runs on interactions.js and again on behaviors/core.js with only the loading part.
eachBundle(["loading"], () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: 0 });
    await openKit(page, region);
    // Time stands still unless the test moves it.
    await page.clock.pauseAt(10000);
  });

  test("fast work: busy at once, no indicator and no message ever", async ({ page }) => {
    await start(page);
    expect(await state(page)).toMatchObject({ busy: "true", skeleton: false, status: "" });
    await page.clock.runFor(150);
    await page.evaluate(() => settle());
    await page.clock.runFor(1000);
    expect(await state(page)).toEqual({
      busy: null,
      skeleton: false,
      bar: false,
      status: "",
      result: "value",
    });
  });

  test("slow work with a skeleton: shown after 400 ms with one message, gone the moment it settles", async ({
    page,
  }) => {
    await start(page);
    await page.clock.runFor(399);
    expect((await state(page)).skeleton).toBe(false);
    await page.clock.runFor(2);
    expect(await state(page)).toMatchObject({ busy: "true", skeleton: true, status: "Loading…" });
    await page.clock.runFor(600);
    await page.evaluate(() => settle());
    await page.clock.runFor(1);
    expect(await state(page)).toMatchObject({ busy: null, skeleton: false, result: "value" });
  });

  test("slow work with a progress bar: once shown it stays at least 500 ms", async ({ page }) => {
    await start(page, { indicator: "#bar" });
    await page.clock.runFor(401);
    expect((await state(page)).bar).toBe(true);
    await page.clock.runFor(50);
    await page.evaluate(() => settle());
    await page.clock.runFor(300);
    expect(await state(page)).toMatchObject({ bar: true, busy: "true", result: undefined });
    await page.clock.runFor(200);
    expect(await state(page)).toMatchObject({ bar: false, busy: null, result: "value" });
  });

  test("a failure ends the wait the same way and rejects", async ({ page }) => {
    await start(page, { fail: true });
    await page.clock.runFor(500);
    await page.evaluate(() => settle());
    await page.clock.runFor(1);
    expect(await state(page)).toMatchObject({ busy: null, skeleton: false, result: "error x" });
  });

  test("the status message is written at most once every 3 seconds", async ({ page }) => {
    await start(page);
    await page.clock.runFor(450);
    await page.evaluate(() => {
      settle();
      document.getElementById("s").textContent = "";
    });
    await page.clock.runFor(10);
    await start(page);
    await page.clock.runFor(450);
    expect((await state(page)).status).toBe("");
    await page.evaluate(() => settle());
    await page.clock.runFor(3000);
    await start(page);
    await page.clock.runFor(450);
    expect((await state(page)).status).toBe("Loading…");
  });
});
