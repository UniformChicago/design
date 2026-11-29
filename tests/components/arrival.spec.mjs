import { test, expect } from "@playwright/test";
import { openKit, fitsWidth } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Arrival (content that replaces a skeleton fades and rises, children staggered) and step progress (a fill
// on the current step's connector and a compact row of dots).
const items = (n) => Array.from({ length: n }, (_, i) => `<p>Item ${i + 1}</p>`).join("");
const region = (n) => `<section id="r"><p role="status" id="s"></p>
  <div data-u-loading hidden id="sk"><div class="u-skeleton u-skeleton--text"><span></span></div></div>
  <div id="c">${items(n)}</div></section>`;
const mark = (page, id = "c") =>
  page.evaluate((id) => UniformInteractions.arrive(document.getElementById(id)), id);
const marked = (page, id = "c") =>
  page.evaluate((id) => document.getElementById(id).hasAttribute("data-u-arrive"), id);
const motion = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#c > *")].map((el) => {
      const s = getComputedStyle(el);
      return { name: s.animationName, delay: s.animationDelay, duration: s.animationDuration };
    }),
  );
const cleared = (page) =>
  page.waitForFunction(() => !document.getElementById("c").hasAttribute("data-u-arrive"));

eachBundle(["loading"], () => {
  test("arrive marks the holder, plays one animation per child and clears the mark at the end", async ({
    page,
  }) => {
    await openKit(page, region(3));
    await mark(page);
    expect(await marked(page)).toBe(true);
    const first = (await motion(page))[0];
    expect(first.name).toBe("u-arrive");
    expect(first.duration).toBe("0.3s");
    await cleared(page);
    expect(await marked(page)).toBe(false);
  });

  test("the arrival animates opacity and transform only", async ({ page }) => {
    await openKit(page, region(2));
    const properties = await page.evaluate(() => {
      const rules = [...document.styleSheets].flatMap((s) =>
        [...s.cssRules].flatMap((r) => [...(r.cssRules ?? [r])]),
      );
      const frames = rules.find((r) => r.name === "u-arrive");
      return [...frames.cssRules]
        .flatMap((frame) => [...frame.style])
        .filter((v, i, a) => a.indexOf(v) === i);
    });
    expect(properties.sort()).toEqual(["opacity", "transform"]);
  });

  test("up to six children stagger and the rest arrive with the sixth", async ({ page }) => {
    await openKit(page, region(9));
    await mark(page);
    const delays = (await motion(page)).map((m) => Math.round(parseFloat(m.delay) * 1000));
    expect(delays).toEqual([0, 50, 100, 150, 200, 250, 250, 250, 250]);
  });

  test("reduced motion: no animation and no mark, the content is simply there", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openKit(page, region(3));
    await mark(page);
    expect(await marked(page)).toBe(false);
    // Written by hand it is still inert.
    await page.evaluate(() => document.getElementById("c").setAttribute("data-u-arrive", ""));
    expect((await motion(page)).every((m) => m.name === "none")).toBe(true);
    await expect(page.locator("#c > p").first()).toHaveCSS("opacity", "1");
  });

  test("a mark written in the markup is removed once it has played", async ({ page }) => {
    await openKit(page, `<div id="c" data-u-arrive>${items(3)}</div>`);
    await cleared(page);
  });

  test("replay restarts the arrival from the first child", async ({ page }) => {
    await openKit(
      page,
      `<div id="c">${items(2)}</div><button type="button" id="b" data-u-arrive-replay="c">Replay</button>`,
    );
    await page.click("#b");
    expect(await marked(page)).toBe(true);
    await cleared(page);
    await page.click("#b");
    expect(await marked(page)).toBe(true);
  });

  test("the arrival moves nothing in the layout", async ({ page }) => {
    await openKit(page, region(4));
    const before = await page.locator("#c").boundingBox();
    await mark(page);
    expect(await page.locator("#c").boundingBox()).toEqual(before);
  });

  test("loading() marks the holder after a skeleton was shown, not after a fast answer", async ({ page }) => {
    await page.clock.install({ time: 0 });
    await openKit(page, region(3));
    await page.clock.pauseAt(10000);
    const run = (ms) =>
      page.evaluate(async (ms) => {
        const c = document.getElementById("c");
        const work = new Promise((done) => setTimeout(done, ms));
        await UniformInteractions.loading(document.getElementById("r"), work, {
          indicator: document.getElementById("sk"),
          arrive: c,
        });
        return c.hasAttribute("data-u-arrive");
      }, ms);
    // Fast: settles before the 400 ms delay, so no skeleton showed and nothing animates.
    const fast = run(100);
    await page.clock.runFor(150);
    expect(await fast).toBe(false);
    // Slow: the skeleton showed, so the content arrives animated, and the mark clears on its own.
    const slow = run(1000);
    await page.clock.runFor(1100);
    expect(await slow).toBe(true);
    await page.clock.runFor(1100);
    expect(await marked(page)).toBe(false);
  });

  test("loading() marks the region itself when no holder is named", async ({ page }) => {
    await page.clock.install({ time: 0 });
    await openKit(page, region(2));
    await page.clock.pauseAt(10000);
    const done = page.evaluate(async () => {
      await UniformInteractions.loading(
        document.getElementById("r"),
        new Promise((resolve) => setTimeout(resolve, 600)),
        { indicator: document.getElementById("sk") },
      );
      return document.getElementById("r").hasAttribute("data-u-arrive");
    });
    await page.clock.runFor(700);
    expect(await done).toBe(true);
  });
});

const steps = `<ol class="u-step-list" id="l"><li data-u-complete="true">One</li>
  <li aria-current="step" id="cur">Two</li><li>Three</li><li>Four</li></ol>`;
const connector = (page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.getElementById("cur"), "::after");
    return {
      transform: s.transform,
      width: s.width,
      origin: s.transformOrigin,
      property: s.transitionProperty,
    };
  });
const progress = (page, value) =>
  page.evaluate(
    (value) => document.getElementById("cur").style.setProperty("--u-step-progress", value),
    value,
  );

test.describe("step progress", () => {
  // The fill eases in; with reduced motion it lands at once, so the values read exactly.
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

  test("the fill is a transform of the connector and follows --u-step-progress", async ({ page }) => {
    await openKit(page, steps, { mount: false });
    // Without the property the fill is empty: the list looks as it always did.
    expect((await connector(page)).transform).toBe("matrix(1, 0, 0, 0, 0, 0)");
    await progress(page, "0.5");
    const half = await connector(page);
    expect(half.transform).toBe("matrix(1, 0, 0, 0.5, 0, 0)");
    expect(half.origin.split(" ")[1]).toBe("0px");
    expect(half.property).toBe("transform");
    // The size never changes with the value.
    await progress(page, "1");
    expect((await connector(page)).width).toBe(half.width);
  });

  test("the connector of the current step is still drawn where it always was", async ({ page }) => {
    await openKit(page, steps, { mount: false });
    const line = await page.evaluate(() => {
      const s = getComputedStyle(document.getElementById("cur"));
      return [s.backgroundSize, s.backgroundPosition];
    });
    expect(line[0]).toMatch(/^1px /);
    expect(line[1]).toBe("13px 34px");
  });

  for (const theme of ["light", "dark"])
    for (const [name, size] of [
      ["390", { width: 390, height: 800 }],
      ["1440", { width: 1440, height: 900 }],
    ])
      test(`row variant at ${name} in ${theme}: dots and a bar, nothing overflows`, async ({ page }) => {
        await page.setViewportSize(size);
        await openKit(
          page,
          `<p class="u-hint">Step 2 of 4</p>
          <ol class="u-step-list u-step-list--row" aria-label="Progress" id="l">
            <li data-u-complete="true">Details</li><li aria-current="step" id="cur">Documents</li>
            <li>Review</li><li>Done</li></ol>`,
          { mount: false, theme },
        );
        await progress(page, "0.5");
        expect(await fitsWidth(page)).toBe(true);
        const boxes = await page.locator("#l > li").evaluateAll((all) =>
          all.map((el) => {
            const r = el.getBoundingClientRect();
            return { w: r.width, h: r.height, bg: getComputedStyle(el).backgroundColor };
          }),
        );
        expect(boxes.map((b) => [b.w, b.h])).toEqual([
          [8, 8],
          [24, 8],
          [8, 8],
          [8, 8],
        ]);
        // The label text is still in the document, only clipped from view.
        await expect(page.locator("#l > li").nth(1)).toHaveText("Documents");
        // Finished dots are the link color, the rest the 3:1 track color: both are contrast-checked roles.
        const tokens = await page.evaluate(() => {
          const probe = document.createElement("i");
          const read = (name) => {
            probe.style.color = `var(${name})`;
            document.body.append(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            return value;
          };
          return { track: read("--u-color-track"), link: read("--u-color-link") };
        });
        expect(boxes[2].bg).toBe(tokens.track);
        expect(boxes[0].bg).toBe(tokens.link);
        const bar = await page.evaluate(() => {
          const s = getComputedStyle(document.getElementById("cur"), "::after");
          return { transform: s.transform, bg: s.backgroundColor };
        });
        expect(bar.transform).toBe("matrix(0.5, 0, 0, 1, 0, 0)");
        expect(bar.bg).toBe(tokens.link);
      });

  test("row variant mirrors in right-to-left", async ({ page }) => {
    await openKit(
      page,
      `<ol class="u-step-list u-step-list--row" id="l"><li data-u-complete="true">A</li>
        <li aria-current="step" id="cur">B</li><li>C</li></ol>`,
      { mount: false, dir: "rtl" },
    );
    const lefts = await page
      .locator("#l > li")
      .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().left));
    expect(lefts[0]).toBeGreaterThan(lefts[1]);
    expect(lefts[1]).toBeGreaterThan(lefts[2]);
    expect(parseFloat((await connector(page)).origin)).toBeGreaterThan(0);
  });
});
