import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { all, example, openMedia, fitsWidth } from "../support/media.mjs";
import { stickyHoverRules, pressedRules } from "../support/browser.mjs";

// The media family together (gallery with the viewer, carousel, image hotspots, tour embed): axe in both
// themes and in increased contrast with the scripted states open, reflow at 200% and 400% zoom in both
// directions, hover only behind a hover query, no layout shift as photos arrive, forced colors, and a strict
// CSP that allows only the page's own origin, frames included.
for (const theme of ["light", "dark"])
  for (const contrast of ["", "more"])
    test(`no axe violations: ${theme}${contrast ? ", increased contrast" : ""}`, async ({ page }) => {
      await page.emulateMedia(contrast ? { contrast: "more" } : {});
      await openMedia(page, all(), { theme, contrast });
      await page.locator(".u-hotspots__marker").first().click();
      await expect(page.locator(".u-hotspots__card")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });

test("no axe violations in the open viewer, both themes", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    await openMedia(page, all(), { theme });
    await page.locator(".u-gallery__open").nth(1).click();
    await expect(page.locator("#photo-viewer")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include("#photo-viewer").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  }
});

for (const [zoom, width] of [
  ["200%", 640],
  ["400%", 320],
])
  for (const dir of ["ltr", "rtl"])
    test(`reflows at ${zoom} zoom (${width} CSS px), ${dir}, with nothing cut off`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openMedia(page, all(), { dir });
      await page.locator(".u-hotspots__marker").nth(2).click();
      expect(await fitsWidth(page)).toBe(true);
      const outside = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        return [
          ...document.querySelectorAll(
            "main .u-hotspots__card, main .u-hotspots__marker, main .u-tour__label, main .u-carousel__nav:not([hidden]), main .u-hotspots__item, main .u-gallery__heading",
          ),
        ]
          .filter((el) => el.getClientRects().length)
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.left < -0.5 || r.right > limit + 0.5;
          })
          .map((el) => el.className);
      });
      expect(outside).toEqual([]);
    });

test("hover styles sit behind a hover query and pressed states do not", async ({ page }) => {
  await openMedia(page, all());
  expect(await page.evaluate(stickyHoverRules)).toEqual([]);
  const { selectors, behindHover } = await page.evaluate(pressedRules);
  // The carousel and viewer buttons are .u-icon-button, whose pressed rule is the one source.
  for (const block of ["u-gallery", "u-icon-button", "u-hotspots", "u-tour"])
    expect(
      selectors.some((s) => s.includes(block)),
      block,
    ).toBe(true);
  expect(behindHover).toEqual([]);
});

test("no layout shift: every photo box has its size before its image arrives", async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route("**/gallery/img/*", async (route) => {
    await gate;
    await route.continue();
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await openMedia(page, all(), { wait: "domcontentloaded", mount: false });
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector(".u-tour__frame")).position === "relative",
  );
  const boxes = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".u-gallery figure, .u-carousel, .u-hotspots__media, .u-tour__frame, .u-hotspots__list",
        ),
      ].map((el) => {
        const r = el.getBoundingClientRect();
        return [Math.round(r.top), Math.round(r.height)];
      }),
    );
  const before = await boxes();
  release();
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete || img.loading === "lazy"),
  );
  expect(await boxes()).toEqual(before);
});

test("forced colors: markers, carousel buttons and the tour control keep a visible edge", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  await openMedia(page, all());
  for (const selector of [".u-hotspots__marker", ".u-carousel__nav--next", ".u-tour__label"]) {
    const width = await page
      .locator(selector)
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
    expect(width, selector).toBeGreaterThanOrEqual(1);
  }
});

test("increased contrast draws the strong border around the photo boxes", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await openMedia(page, all(), { contrast: "more" });
  const [figure, strong] = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--u-color-border-strong)";
    document.body.append(probe);
    return [
      getComputedStyle(document.querySelector(".u-gallery figure")).borderTopColor,
      getComputedStyle(probe).color,
    ];
  });
  expect(figure).toBe(strong);
});

test("under a strict CSP the media render, mount and run with no violation", async ({ page }) => {
  const violations = [];
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()));
  await page.route("**/media-csp.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: {
        "content-security-policy":
          "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; frame-src 'self'; base-uri 'none'",
      },
      body:
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
        `<link rel="stylesheet" href="/dist/design.css">` +
        `<link rel="stylesheet" href="/dist/widgets.css"><script src="/dist/strings.js"></script>` +
        `<script src="/dist/interactions.js"></script><script src="/tests/fixtures/controls-mount.js"></script></head>` +
        `<body class="u-root"><main>${all()}</main></body></html>`,
    }),
  );
  await page.goto("/media-csp.html");
  await expect(page.locator("[data-u-hotspots]")).toHaveAttribute("data-u-ready", "");
  await page.locator(".u-hotspots__marker").first().click();
  await expect(page.locator(".u-hotspots__card")).toBeVisible();
  // The marker's position is set through the CSSOM, which the policy allows.
  expect(
    await page
      .locator(".u-hotspots__marker")
      .first()
      .evaluate((el) => el.style.left),
  ).toBe("30%");
  await page.locator(".u-carousel__nav--next").click();
  await expect(page.locator(".u-carousel__count")).toHaveText("2 of 3");
  await page.locator(".u-tour__load").click();
  await expect(page.locator(".u-tour iframe")).toBeAttached();
  await expect(page.locator(".u-tour")).not.toHaveAttribute("data-u-state", /.*/);
  await page.locator(".u-gallery__open").first().click();
  await expect(page.locator("#photo-viewer")).toBeVisible();
  expect(violations).toEqual([]);
});

test("each example on its own fits a 320px container", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const name of ["gallery", "carousel", "hotspots", "tour", "viewer"]) {
    await openMedia(page, example(name));
    expect(await fitsWidth(page), name).toBe(true);
  }
});

// What `design add gallery` and `design add carousel` print is the catalog entry's dependencies: a page that
// loads exactly those files (conditional ones included, since the viewer is the condition under test) and
// nothing else opens a photo full screen.
for (const id of ["gallery", "carousel"])
  test(`the files the catalog lists for ${id} are enough to open the viewer`, async ({ page }) => {
    const catalog = JSON.parse(readFileSync(new URL("../../dist/catalog.json", import.meta.url), "utf8"));
    const entry = catalog.components.find((item) => item.id === id);
    const files = entry.dependencies
      .map((line) => /^([\w./-]+\.(?:css|js))(?: \((.+)\))?$/.exec(line))
      .filter(Boolean)
      .map(([, file, condition]) => ({ file, condition }));
    for (const [file, condition] of [
      ["behaviors/core.js", null],
      ["behaviors/gallery.js", "for failed photos"],
      ["behaviors/viewer.js", "to open photos full screen"],
      ["widgets.css", "for the viewer"],
    ])
      expect(files.find((f) => f.file === file)?.condition ?? null, `${id}: ${file}`).toBe(
        id === "gallery" && file === "behaviors/core.js"
          ? "for failed photos; to open photos full screen"
          : condition,
      );
    for (const { condition } of files) expect(condition ?? "").not.toMatch(/\bpart\b/);
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/dist/vars.css");
    const head = files
      .map(({ file }) =>
        file.endsWith(".css")
          ? `<link rel="stylesheet" href="/dist/${file}" />`
          : `<script src="/dist/${file}"></script>`,
      )
      .join("");
    const body = example(id) + (id === "carousel" ? example("viewer") : "");
    await page.setContent(
      `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${head}</head>` +
        `<body class="u-root"><main>${body}</main></body></html>`,
      { waitUntil: "load" },
    );
    await page.evaluate(() => UniformInteractions.mount(document));
    await page.locator(`.u-${id}__open`).first().click();
    await expect(page.locator("#photo-viewer")).toBeVisible();
    expect(await page.locator("#photo-viewer").evaluate((d) => d.open && d.dataset.uReady === "")).toBe(true);
    expect(errors).toEqual([]);
  });
