import { test, expect } from "@playwright/test";
import { SITE, allowClipboard } from "./support/browser.mjs";
import AxeBuilder from "@axe-core/playwright";
const PLAYGROUND = SITE + "/playground/";
const openSettings = async (page) => {
  const toggle = page.locator("#customize-toggle");
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
};
// The kit's segmented controls are radios under their labels: act on the label, as a person does.
const choose = (page, attribute, value) => page.locator(`label:has([${attribute}="${value}"])`).click();
const chooseStarter = async (page, id) => {
  const picker = page.locator("#starter-picker");
  if (await picker.isVisible()) await picker.selectOption(id);
  else await page.locator(`[data-preset="${id}"]`).click();
};

test("patterns preserve edits, reset, change states and copy the current HTML", async ({
  page,
  context,
  browserName,
}) => {
  await allowClipboard(context, browserName);
  await page.goto(PLAYGROUND + "#records");
  await openSettings(page);
  const preview = page.frameLocator("#preview");
  await expect(preview.getByRole("heading", { name: "Your documents" })).toBeVisible();
  await page.getByRole("combobox", { name: "State", exact: true }).selectOption("Complete");
  await expect(preview.getByText("Complete", { exact: true })).toHaveCount(3);
  await page.getByLabel("Heading", { exact: true }).fill("Sample records");
  await expect(preview.getByRole("heading", { name: "Sample records" })).toBeVisible();
  await page.locator("summary").click();
  await page
    .locator("#editor")
    .fill('<section class="u-panel"><h2 class="u-heading">Custom preview</h2></section>');
  await expect(preview.getByRole("heading", { name: "Custom preview" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy HTML", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Copy HTML", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Custom preview");
  await chooseStarter(page, "form");
  await chooseStarter(page, "records");
  await expect(preview.getByRole("heading", { name: "Custom preview" })).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Your documents" })).toBeVisible();
});

test("all starter states render accessibly in both themes", async ({ page }) => {
  test.setTimeout(90_000);
  const specimen = await page.context().newPage();
  await page.goto(PLAYGROUND + "#records");
  await openSettings(page);
  for (const theme of ["dark", "light"]) {
    await choose(page, "data-theme-choice", theme);
    for (const id of ["records", "form", "empty", "buttons", "callout"]) {
      await chooseStarter(page, id);
      const states = await page.locator("#variant option").allTextContents();
      for (const state of states) {
        await page.locator("#variant").selectOption(state);
        await expect(page.frameLocator("#preview").locator("html")).toHaveAttribute("data-u-theme", theme);
        // Audit the exact preview document separately so its no-script sandbox
        // cannot prevent axe from inspecting component content.
        await specimen.setContent(
          await page
            .locator("#preview")
            .evaluate((frame) => `<!doctype html>${frame.contentDocument.documentElement.outerHTML}`),
        );
        const result = await new AxeBuilder({ page: specimen })
          .setLegacyMode()
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"])
          .analyze();
        expect(
          result.violations.map((v) => `${v.id}: ${v.nodes.length}`),
          `${theme}/${id}/${state}`,
        ).toEqual([]);
      }
    }
  }
  await specimen.close();
  // On phones the width toggle is hidden: the preview is already mobile width.
  const mobile = page.locator('label:has([data-device="mobile"])');
  const desktop = await mobile.isVisible();
  if (desktop) await mobile.click();
  expect(
    await page.locator("#preview").evaluate((el) => el.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(desktop ? 390 : page.viewportSize().width);
});

test("edited HTML cannot execute scripts, navigate links, or load external resources", async ({ page }) => {
  const external = [];
  page.on("request", (request) => {
    if (request.url().startsWith("https://example.com")) external.push(request.url());
  });
  await page.goto(PLAYGROUND + "#records");
  await openSettings(page);
  await page.locator("summary").click();
  await page
    .locator("#editor")
    .fill(
      '<script>parent.document.title="injected"</script><img src="https://example.com/probe" onerror="parent.document.title=\'injected\'"><a href="https://example.com">External</a><h2>Safe heading</h2>',
    );
  const frame = page.frameLocator("#preview");
  await expect(frame.getByRole("heading", { name: "Safe heading" })).toBeVisible();
  await expect(frame.locator("script")).toHaveCount(0);
  await expect(frame.locator("a")).not.toHaveAttribute("href");
  await expect(page).toHaveTitle("Playground · Uniform Design");
  expect(external).toEqual([]);
});

test("switching lab starters and states keeps the frame and controls in place", async ({ page }) => {
  await page.goto(PLAYGROUND + "#records");
  await openSettings(page);
  await expect(page.frameLocator("#preview").getByRole("heading", { name: "Your documents" })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.labDocument = document.getElementById("preview").contentDocument;
  });
  const geometry = () =>
    page.locator(".g-stage, .g-toolbar, #canvas, .g-customize, .g-editor").evaluateAll((nodes) =>
      nodes
        .filter((node) => !matchMedia("(max-width: 700px)").matches || !node.matches(".g-editor"))
        .map((node) => {
          const rect = node.getBoundingClientRect();
          // Choosing a lower starter scrolls the library; measure its panel within that scroll.
          const scrolled = node.closest(".g-library")?.scrollTop ?? 0;
          return [
            rect.x,
            // The editor sits under the frame, so only its place across and its size are fixed.
            node.matches(".g-editor")
              ? 0
              : node.closest(".g-library")
                ? rect.y - node.closest(".g-library").getBoundingClientRect().y + scrolled
                : rect.y + window.scrollY,
            rect.width,
            // The stage and canvas are as tall as the pattern inside them; everything else must not move.
            ...(node.matches(".g-stage, #canvas") ? [] : [rect.height]),
          ].map(Math.round);
        }),
    );
  const initial = await geometry();
  for (const id of await page
    .locator("[data-preset]")
    .evaluateAll((buttons) => buttons.map((button) => button.dataset.preset))) {
    await chooseStarter(page, id);
    for (const state of await page.locator("#variant option").allTextContents()) {
      if (await page.locator("#variant").isEnabled()) await page.locator("#variant").selectOption(state);
      expect(await geometry(), `${id}/${state}`).toEqual(initial);
      expect(
        await page.evaluate(() => window.labDocument === document.getElementById("preview").contentDocument),
      ).toBe(true);
    }
  }
});

test("the initial lab is visible and keeps its geometry while JavaScript initializes", async ({ page }) => {
  const script = "**/playground/playground.js*";
  await page.route(script, (route) => route.abort());
  await page.goto(PLAYGROUND);
  await expect(page.locator("#workspace")).toBeVisible();
  await expect(
    page.frameLocator("#live-preview").getByRole("heading", { name: "Explore Chicago", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const geometry = () =>
    page.locator("#workspace, .g-library, .g-stage, #canvas, .g-customize").evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return [
          rect.x,
          rect.y + window.scrollY,
          rect.width,
          // Once scripts run the frame is sized to its content, so the stage's own height can change.
          ...(node.matches("#workspace, .g-stage, #canvas") ? [] : [rect.height]),
        ].map(Math.round);
      }),
    );
  const before = await geometry();
  const count = await page.locator("[data-preset]").count();
  await page.unroute(script);
  await page.reload();
  await expect(page.locator("#s-theme")).toBeVisible();
  expect(await geometry()).toEqual(before);
  await openSettings(page);
  await page.getByLabel("Heading", { exact: true }).fill("Initialized lab");
  await expect(page.frameLocator("#preview").getByRole("heading", { name: "Initialized lab" })).toBeVisible();
  expect(await page.locator("[data-preset]").count()).toBe(count);
});

test("complete workflows are editable starters with working isolated previews", async ({ page }) => {
  await page.goto(PLAYGROUND + "#status-dashboard");
  await openSettings(page);
  const live = page.frameLocator("#live-preview");
  await expect(live.locator("#kpi-review [data-u-review-count]")).toHaveText("3");
  await live.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(live.locator("#kpi-review [data-u-review-count]")).toHaveText("2");
  await page.locator("#sample-title").fill("My transaction overview");
  await expect(page.locator("#preview")).toBeVisible();
  await expect(
    page.frameLocator("#preview").getByRole("heading", { name: "My transaction overview" }),
  ).toBeVisible();
  await expect(page.locator("#editor")).toHaveValue(/My transaction overview/);
  await chooseStarter(page, "searchable-collection");
  await expect(live.getByRole("heading", { name: "Document collection", exact: true })).toBeVisible();
  await chooseStarter(page, "status-dashboard");
  await expect(
    page.frameLocator("#preview").getByRole("heading", { name: "My transaction overview" }),
  ).toBeVisible();
  await expect(page.locator(".g-library a[href*='workflows/']")).toHaveCount(0);
});

test("live and markup use matching page, control and map geometry", async ({ page }) => {
  await page.goto(PLAYGROUND + "#map-list");
  const live = page.frameLocator("#live-preview");
  await expect(live.getByRole("heading", { name: "Explore Chicago", exact: true })).toBeVisible();
  const boxes = (frame) =>
    frame.locator("body").evaluate(async (body) => {
      // Measure a finished frame: loaded stylesheets and fonts.
      if (document.readyState !== "complete") await new Promise((done) => addEventListener("load", done));
      await document.fonts.ready;
      return [
        ".u-map__bar",
        ".u-map__search",
        ".u-map__chips",
        ".u-map__tally",
        ".u-map__layout",
        ".u-map__results",
        ".u-map__surface",
      ].map((selector) => {
        const rect = body.querySelector(selector).getBoundingClientRect();
        return [rect.x, rect.y + window.scrollY, rect.width, rect.height].map(Math.round);
      });
    });
  const initial = await boxes(live);
  await choose(page, "data-preview-mode", "markup");
  await expect(page.locator("#preview")).toBeVisible();
  await expect(page.frameLocator("#preview").locator(".u-map__surface")).toBeVisible();
  // Each frame is sized to its own content, so a pixel of rounding in a viewport-relative box is not a difference.
  await expect
    .poll(async () =>
      (await boxes(page.frameLocator("#preview"))).every((box, i) =>
        box.every((value, j) => Math.abs(value - initial[i][j]) <= 1),
      ),
    )
    .toBe(true);
});

test("phone starter picker shows full names and stacks customization fields", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(PLAYGROUND);
  const picker = page.getByRole("combobox", { name: "Interface", exact: true });
  await expect(picker).toBeVisible();
  await expect(page.locator("#presets")).toBeHidden();
  await expect(page.locator("#starter-settings")).toBeHidden();
  const preview = await page.locator("#canvas").boundingBox();
  expect(preview.y).toBeLessThan(640);
  const padding = await picker.evaluate((select) => {
    const style = getComputedStyle(select);
    return [parseFloat(style.paddingTop), parseFloat(style.paddingBottom)];
  });
  expect(Math.abs(padding[0] - padding[1])).toBeLessThan(1);
  await picker.selectOption("buttons");
  await openSettings(page);
  await expect(page.locator('[data-preset="buttons"]')).toHaveAttribute("aria-current", "page");
  const state = await page.locator("#variant").boundingBox();
  const heading = await page.locator("#sample-title").boundingBox();
  expect(heading.y).toBeGreaterThan(state.y + state.height);
  expect(heading.width).toEqual(state.width);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});

for (const width of [320, 390, 430, 700]) {
  test(`phone preview uses the viewport and keeps listing content close at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(PLAYGROUND + "#map-list");
    const live = page.frameLocator("#live-preview");
    const frame = page.locator("#live-preview");
    await expect(live.locator(".u-map__surface")).toHaveAttribute("data-u-state", /ready|list-only|error/);
    await live.locator('[data-u-map-view="list"]').check({ force: true });
    const photo = live.locator(".u-card__media").first();
    await expect(photo).toBeVisible();
    await expect
      .poll(() =>
        frame.evaluate((el) =>
          Math.abs(el.clientHeight - el.contentDocument.body.getBoundingClientRect().height),
        ),
      )
      .toBeLessThanOrEqual(1);
    const canvas = await page.locator("#canvas").boundingBox();
    expect(canvas.y).toBeLessThan(640);
    // A reserved desktop scrollbar gutter can be included in html.clientWidth.
    const availableWidth = await page.evaluate(() => document.body.getBoundingClientRect().width);
    expect(canvas.width).toBe(availableWidth);
    // The frame lays out after its resize; wait for it to settle as the frame-height check above does.
    await expect
      .poll(async () => (await live.locator(".u-map__results").boundingBox()).width)
      .toBeGreaterThanOrEqual(availableWidth - 34);
    expect((await photo.boundingBox()).y).toBeLessThan(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath("phone-preview.png") });
    // Tap only once the frame has stopped resizing to its content, as a person would.
    await expect
      .poll(async () => {
        const before = await frame.evaluate((el) => el.clientHeight);
        await page.waitForTimeout(250);
        return before === (await frame.evaluate((el) => el.clientHeight));
      })
      .toBe(true);
    await live.locator('[data-u-select="courtyard"]').evaluate((el) => el.click());
    // The sheet opens at its peek position; expand it to its top snap position once it has risen and settled.
    await expect(live.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "peek");
    const expand = () =>
      live.locator(".u-sheet__dialog").evaluate(async (element) => {
        await Promise.all(element.ownerDocument.getAnimations().map((a) => a.finished.catch(() => {})));
        element.scrollTo({ top: element.querySelector(".u-map__sheet").offsetTop, behavior: "instant" });
      });
    const photos = live.locator(".u-gallery__photos");
    await expect(photos).toBeVisible();
    // The photos load into the sheet and move its snap position; expand again until it has settled there.
    await expect
      .poll(async () => {
        await expand();
        return (await photos.boundingBox()).y;
      })
      .toBeGreaterThanOrEqual(0);
    await expect
      .poll(async () => {
        await expand();
        // The photos follow the sheet's sticky header, which now sits under the 56px handle bar.
        const header = await live.locator(".u-map__sheet > .u-overlay__header").boundingBox();
        return (await photos.boundingBox()).y - (header.y + header.height);
      })
      .toBeLessThan(40); // the old 96px bound less the 56px handle bar: the overview padding
    const snap = await photos.evaluate((el) => {
      const second = el.children[1];
      const target = second.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
      el.scrollLeft = target * 0.7;
      return target;
    });
    await expect.poll(() => photos.evaluate((el) => el.scrollLeft)).toBeCloseTo(snap, 0);
    // A native finger drag needs CDP input, which only Chromium offers; on WebKit the drag is verified on
    // a real iPhone at each device checkpoint.
    if (
      width === 390 &&
      info.project.use.defaultBrowserType !== "webkit" &&
      info.project.use.defaultBrowserType !== "firefox"
    ) {
      await photos.evaluate((el) => {
        el.scrollLeft = 0;
      });
      await expect.poll(() => photos.evaluate((el) => el.scrollLeft)).toBe(0);
      const box = await photos.boundingBox();
      const session = await page.context().newCDPSession(page);
      const y = box.y + box.height / 2;
      const start = box.x + box.width - 24;
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: start, y }] });
      for (let step = 1; step <= 8; step++) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: start - ((box.width - 48) * step) / 8, y }],
        });
        await page.waitForTimeout(16); // Simulate a finger moving over successive display frames.
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
      await expect.poll(() => photos.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      await expect
        .poll(() =>
          photos.evaluate(
            (el, stride) => Math.abs(el.scrollLeft / stride - Math.round(el.scrollLeft / stride)),
            snap,
          ),
        )
        .toBeLessThan(0.01);
    }
    const secondPhoto = await photos.locator("figure").nth(1).boundingBox();
    expect(secondPhoto.width).toBeGreaterThanOrEqual(availableWidth - 34);
    await live.locator("#map-sheet-title").focus();
    await page.keyboard.press("Escape");
    await expect(frame).not.toHaveClass(/g-preview-fullscreen/);
    for (const theme of ["light", "dark"]) {
      await choose(page, "data-theme-choice", theme);
      await live.locator('[data-u-select="courtyard"]').evaluate((el) => el.click());
      await expect(live.locator("html")).toHaveAttribute("data-u-theme", theme);
      await expand();
      await photos.evaluate((el) => el.scrollIntoView());
      await page.screenshot({ path: info.outputPath(`phone-photos-${theme}.png`) });
      await live.locator("#map-sheet-title").focus();
      await page.keyboard.press("Escape");
      await expect(frame).not.toHaveClass(/g-preview-fullscreen/);
    }
    const filter = live.getByLabel("Home type", { exact: true });
    await filter.scrollIntoViewIfNeeded();
    const filterPosition = await page.evaluate(() => scrollY);
    await filter.selectOption("House");
    await expect(live.locator("[data-u-map-count]")).toHaveText("2 homes");
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    expect(await page.evaluate(() => scrollY)).toBe(filterPosition);
    await expect(live.locator("[data-u-selection-facts]")).toBeHidden();
  });
}

test("/gallery/ is a static redirect to the Playground", async ({ page, request }) => {
  const html = await (await request.get(SITE + "/gallery/")).text();
  expect(html).toContain('http-equiv="refresh"');
  expect(html).toContain('<link rel="canonical" href="https://design.uniformrealestate.com/playground/"');
  expect(html).toContain('<a href="../playground/">');
  expect(html).not.toContain("<script");
  await page.goto(SITE + "/gallery/");
  await page.waitForURL("**/playground/");
  await expect(page.getByRole("heading", { level: 1, name: "Playground" })).toBeAttached();
});

test("the first screen shows the interface presets and groups", async ({ page }) => {
  await page.goto(PLAYGROUND);
  await expect(page.locator(".g-library .u-group-label")).toHaveText(
    ["Full pages", "Parts"].map((t) => new RegExp(t, "i")),
  );
  expect(await page.locator("[data-preset] .g-glyph").count()).toBe(
    await page.locator("[data-preset]").count(),
  );
  for (const gone of [
    "Interactive preview",
    "Built with Uniform CSS",
    "script-free markup preview",
    "Edits stay here",
  ])
    await expect(page.getByText(gone)).toHaveCount(0);
  await expect(page.getByText("Example data", { exact: true })).toHaveCount(1);
});

const openCustomize = async (page) => {
  const toggle = page.locator("#customize-toggle");
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
};

test("Copy is first and visible, Reset is off until something changes and offers Undo", async ({
  page,
  context,
  browserName,
}) => {
  await allowClipboard(context, browserName);
  await page.goto(PLAYGROUND + "#records");
  const copy = page.getByRole("button", { name: "Copy HTML", exact: true });
  const reset = page.getByRole("button", { name: "Reset", exact: true });
  await expect(copy).toBeVisible();
  await expect(copy).not.toHaveClass(/quiet/);
  await expect(reset).toHaveClass(/quiet/);
  await expect(reset).toBeDisabled();
  await copy.click();
  await expect(page.locator("#copy")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Your documents");
  await openCustomize(page);
  await page.getByLabel("Heading", { exact: true }).fill("Edited records");
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(page.locator("#editor")).toHaveValue(/Your documents/);
  await expect(reset).toBeDisabled();
  await page.locator(".u-toaster").getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#editor")).toHaveValue(/Edited records/);
  await expect(reset).toBeEnabled();
});

test("on a phone Copy and Reset sit in a bar stuck to the bottom of the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(PLAYGROUND + "#form");
  const bar = page.locator(".g-actions");
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  const box = await bar.boundingBox();
  expect(box.y + box.height).toBeGreaterThan(844 - 4);
  expect(box.y + box.height).toBeLessThanOrEqual(844 + 1);
});

for (const width of [390, 1280]) {
  test(`every pattern's frame is as tall as its content at ${width}px, with nothing clipped`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: width < 700 ? 844 : 800 });
    await page.goto(PLAYGROUND);
    const ids = await page
      .locator("[data-preset]")
      .evaluateAll((links) => links.map((l) => l.dataset.preset));
    for (const id of ids) {
      await chooseStarter(page, id);
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const frame = document.querySelector("#device iframe:not([hidden])");
              const doc = frame.contentDocument;
              if (!doc?.body || doc.readyState !== "complete") return "loading";
              const content = Math.ceil(doc.body.getBoundingClientRect().height);
              const clipped = doc.documentElement.scrollHeight > frame.clientHeight + 1;
              return [Math.abs(frame.clientHeight - Math.max(480, content)) <= 2, clipped].join();
            }),
          { message: id, timeout: 15_000 },
        )
        .toBe("true,false");
    }
  });
}

test("each pattern has its own deep link", async ({ page }) => {
  await page.goto(PLAYGROUND);
  const ids = await page.locator("[data-preset]").evaluateAll((links) => links.map((l) => l.dataset.preset));
  expect(ids).toEqual(expect.arrayContaining(["map-list", "records", "auth"]));
  for (const id of ids) {
    await page.goto(PLAYGROUND + "#" + id);
    await expect(page.locator(`[data-preset="${id}"]`)).toHaveAttribute("aria-current", "page");
    await expect(page.locator("#starter-picker")).toHaveValue(id);
    await expect(page.locator("#pattern-name")).not.toHaveText("");
  }
  await page.goto(PLAYGROUND + "#records");
  const link = page.locator('[data-preset="form"]');
  if (await link.isVisible()) {
    await link.click();
    await expect(page).toHaveURL(/#form$/);
    await page.goBack();
    await expect(page).toHaveURL(/#records$/);
    await expect(page.locator("#pattern-name")).toHaveText("Record list");
  }
});

test("editing switches to the edited view and says so; Back to Live returns", async ({ page }) => {
  await page.goto(PLAYGROUND + "#status-dashboard");
  const chip = page.locator("#edit-chip");
  await expect(chip).toBeHidden();
  await expect(page.locator("#live-preview")).toBeVisible();
  await openCustomize(page);
  await page.locator("#sample-title").fill("Mine");
  await expect(chip).toContainText("Showing your edits: Live is paused.");
  await expect(page.locator("#preview")).toBeVisible();
  await chip.getByRole("button", { name: "Back to Live" }).click();
  await expect(chip).toBeHidden();
  await expect(page.locator("#live-preview")).toBeVisible();
  await expect(page.locator("#mode-group .u-segmented__input").first()).toBeChecked();
});

test("the device stage snaps to 390, 768 and 1280 and labels the width", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.goto(PLAYGROUND + "#records");
  await choose(page, "data-device", "mobile");
  const frame = page.locator("#preview");
  for (const width of [390, 768, 1280]) {
    await choose(page, "data-width", String(width));
    await expect(page.locator("#canvas")).toHaveAttribute("data-size", String(width));
    // The frame snaps to the width, or to the stage when the stage is narrower, and the label says which.
    await expect
      .poll(async () => {
        const actual = await frame.evaluate((el) => Math.round(el.getBoundingClientRect().width));
        const label = await page.locator("#device-label").textContent();
        return label === `Mobile · ${actual} px` && actual <= width && (width > 768 || actual === width);
      })
      .toBe(true);
  }
  await choose(page, "data-device", "desktop");
  await expect(page.locator("#device-label")).toBeHidden();
});

test("when the pattern is taller than the screen the stage scrolls and a cue says so", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto(PLAYGROUND + "#component-states");
  const viewport = page.locator("#viewport");
  await expect(page.locator("#scroll-cue")).toBeVisible();
  expect(await viewport.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  // One scroller: the frame itself never scrolls inside.
  expect(
    await page
      .locator("#live-preview")
      .evaluate((f) => f.contentDocument.documentElement.scrollHeight <= f.clientHeight + 1),
  ).toBe(true);
  await viewport.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(page.locator("#scroll-cue")).toBeHidden();
});

test("property detail is a full starter view with interactive plan, viewer and location map", async ({
  page,
}) => {
  if (page.viewportSize().width >= 768) await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(PLAYGROUND + "#property-detail");
  const live = page.frameLocator("#live-preview");
  await expect(live.locator("body")).toHaveClass(/p-live/);
  await expect(live.locator(".g-library,.s-header")).toHaveCount(0);
  await expect(
    live.getByRole("heading", { name: "The Northfield Brick Bungalow", exact: true }),
  ).toBeVisible();
  await expect(live.locator(".s-header,.u-app__nav,.s-example-back,.u-listing__back")).toHaveCount(0);
  await expect(live.locator("[data-u-listing-map]")).toHaveAttribute("data-u-state", "ready");
  await expect(live.locator("#location")).toContainText("Demonstration location only");
  await expect(live.locator(".u-plan__svg")).toBeVisible();
  await live.locator(".u-listing__mosaic a").first().click();
  await expect(live.locator("#photo-viewer")).toBeVisible();
  if (page.viewportSize().width > 700) {
    const stageBox = await page.locator("#viewport").boundingBox();
    const imgBox = await live.locator("#photo-viewer .u-viewer__content > img").boundingBox();
    expect(imgBox.y).toBeGreaterThanOrEqual(stageBox.y);
    expect(imgBox.y + imgBox.height).toBeLessThanOrEqual(stageBox.y + stageBox.height);
  }
  await page.keyboard.press("Escape");
  await expect(live.locator("#photo-viewer")).not.toBeVisible();
  await expect(page.locator(".g-library")).toHaveCount(1);
});
