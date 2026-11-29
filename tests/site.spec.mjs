import { test, expect } from "@playwright/test";
import { SITE, allowClipboard } from "./support/browser.mjs";
import { exampleMarkup } from "../build/example-assets.mjs";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const registry = JSON.parse(readFileSync(new URL("../tokens/registry.json", import.meta.url), "utf8"));

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const axe = async (page) =>
  (await new AxeBuilder({ page }).setLegacyMode().withTags(TAGS).analyze()).violations.map(
    (v) =>
      `${v.id}: ${v.nodes.length} node(s)\n${v.nodes.map((node) => `${JSON.stringify(node.target)}: ${node.failureSummary}`).join("\n")}`,
  );

for (const path of [
  "/",
  "/components/",
  "/playground/",
  "/agent/",
  "/playground/examples/multi-step-intake.html",
  "/playground/examples/status-dashboard.html",
  "/playground/examples/searchable-collection.html",
  "/playground/examples/component-states.html",
  "/playground/examples/map-list.html",
]) {
  test(`docs ${path}: zero axe violations, no horizontal scroll, no console errors`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const consoleError = (m) => m.type() === "error" && errors.push(m.text());
    page.on("console", consoleError);
    // The home's demo advances by itself and fades each pane out, and a scan that lands in a fade measures text
    // at partial opacity; reduced motion holds one still state, as the other axe checks do.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(SITE + path);
    const [sw, cw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(sw).toBeLessThanOrEqual(cw);
    expect(errors).toEqual([]);
    // Axe injects its own script into the deliberately script-free preview.
    // Check application console output before that instrumentation.
    page.off("console", consoleError);
    // Scripts may navigate a preview frame after the page loads; audit once every frame has finished.
    await page.waitForFunction(() =>
      [...document.querySelectorAll("iframe")].every(
        (frame) => frame.contentDocument?.readyState === "complete",
      ),
    );
    await page.evaluate(async () => {
      const anims = Array.from(document.querySelectorAll(".h-window__body > *")).flatMap((el) =>
        el.getAnimations(),
      );
      await Promise.all(anims.map((a) => a.finished));
    });
    expect(await axe(page)).toEqual([]);
  });

  test(`docs ${path}: every same-site link, image, stylesheet and script resolves`, async ({ page }) => {
    await page.goto(SITE + path);
    const refs = await page.evaluate(() =>
      [...document.querySelectorAll("a[href], link[href], img[src], script[src]")]
        .map((e) => e.href || e.src)
        .filter((u) => u.startsWith(location.origin))
        .map((u) => u.split("#")[0]),
    );
    expect(refs.length).toBeGreaterThan(5);
    for (const u of new Set(refs)) expect((await page.request.get(u)).status(), u).toBe(200);
  });
}

test("the light theme also has zero axe violations, and the choice survives a reload", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const toggle = page.locator("#s-theme");
  await expect(toggle).toHaveAccessibleName("Theme: System. Switch to Light.");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
  await expect(toggle).toHaveAccessibleName("Theme: Light. Switch to Dark.");
  expect(await axe(page)).toEqual([]);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
});

test("docs and Playground share one header: same position, size and controls", async ({ page }) => {
  const shell = async (path) => {
    await page.goto(SITE + path);
    await expect(page.locator("#s-theme")).toBeVisible();
    return page.evaluate(() => {
      const box = (e) => {
        const r = e.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height].map(Math.round);
      };
      return {
        header: box(document.querySelector(".u-shell-header")),
        brand: box(document.querySelector(".s-brand")),
        // The docs pages add a search field before the shared controls; the controls themselves match.
        controls: [...document.querySelectorAll(".u-shell-header__actions > :not(.s-search)")].map(box),
      };
    });
  };
  const docs = await shell("/components/");
  expect(docs.controls).toHaveLength(2);
  for (const path of [
    "/components/",
    "/playground/",
    "/agent/",
    "/playground/examples/multi-step-intake.html",
    "/playground/examples/map-list.html",
  ]) {
    expect(await shell(path)).toEqual(docs);
  }
});

test("every sidebar anchor points at a section on the page", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const ids = await page
    .locator('.s-side a[href^="#"]')
    .evaluateAll((as) => as.map((a) => a.getAttribute("href").slice(1)));
  expect(ids.length).toBeGreaterThan(15);
  for (const id of ids) expect(await page.locator(`[id="${id}"]`).count(), id).toBe(1);
});

test("each live example renders its source exactly, and the code block shows that same source", async ({
  page,
}) => {
  await page.goto(SITE + "/components/");
  const names = readdirSync(new URL("../site/examples/", import.meta.url)).map((f) =>
    f.replace(/\.html$/, ""),
  );
  const shown = await page.locator(".s-example .s-code code").allTextContents();
  for (const name of names) {
    const src = exampleMarkup(ROOT, `site/examples/${name}.html`).trimEnd();
    expect(shown, name).toContain(src);
  }
  expect(await page.locator(".s-example").count()).toBe(names.length);
});

test("copy buttons appear with JavaScript and copy the code", async ({ page, context, browserName }) => {
  await allowClipboard(context, browserName);
  await page.goto(SITE + "/");
  const first = page.locator("#get-started button[data-copy]").first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(first).toHaveAttribute("data-u-state", "copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `npm install --save-exact github:UniformChicago/design#v${version}`,
  );
});

test("docs show the current version and every color token", async ({ page }) => {
  await page.goto(SITE + "/");
  await expect(page.locator("#get-started pre code").first()).toContainText(`design#v${version}`);
  await page.goto(SITE + "/components/");
  expect(await page.locator("#color .s-role").count()).toBe(
    Object.values(registry.roles).filter((role) => role.category === "color" && role.type === "color").length,
  );
});

test("menus retain native scrolling with hidden scrollbars", async ({ page }) => {
  for (const width of [1280]) {
    await page.setViewportSize({ width, height: 600 });
    await page.goto(SITE + "/components/");
    const result = await page.locator(".s-side").evaluate((menu) => {
      const style = getComputedStyle(menu);
      menu.scrollTo({ left: menu.scrollWidth, top: menu.scrollHeight, behavior: "instant" });
      return {
        scrollbar: style.scrollbarWidth,
        moved: menu.scrollLeft > 0 || menu.scrollTop > 0,
      };
    });
    expect(result.scrollbar).toBe("none");
    expect(result.moved).toBe(true);
  }
});

test("code headers retain their height when copy controls are revealed", async ({ page }) => {
  await page.goto(SITE + "/components/");
  await expect(page.locator(".s-code-bar .s-copy").first()).toBeVisible();
  const heights = await page
    .locator(".s-code-bar:has(.s-copy)")
    .first()
    .evaluate((bar) => {
      const control = bar.querySelector("button");
      const shown = bar.getBoundingClientRect().height;
      control.hidden = true;
      const hidden = bar.getBoundingClientRect().height;
      control.hidden = false;
      return { shown, hidden };
    });
  expect(heights.shown).toBe(heights.hidden);
});

test("the dialog example opens, confirms and restores focus", async ({ page }) => {
  await page.goto(SITE + "/components/#dialogs");
  const trigger = page.getByRole("button", { name: "Review offer", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Accept this offer?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(page.locator("#example-dialog-status")).toContainText("Offer accepted");
});

test("shared headers omit redundant Playground navigation", async ({ page }) => {
  for (const path of ["/", "/components/", "/playground/", "/icons/", "/agent/"]) {
    await page.goto(SITE + path);
    await expect(page.locator(".u-shell-header .s-pages, .u-shell-header .s-header-link")).toHaveCount(0);
  }
});

test("every docs page carries link-preview tags whose image and icon resolve", async ({ page }) => {
  for (const path of ["/", "/playground/", "/agent/", "/playground/examples/map-list.html"]) {
    await page.goto(SITE + path);
    const meta = (key) =>
      page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute("content");
    expect(await meta("og:title")).toBe(await page.title());
    expect(await meta("og:description")).toBeTruthy();
    expect(await meta("og:url")).toBe(`https://design.uniformrealestate.com${path}`);
    expect(await meta("og:image")).toBe("https://design.uniformrealestate.com/og.png");
    expect(await meta("twitter:card")).toBe("summary_large_image");
  }
  for (const [asset, size] of [
    ["/og.png", 200_000],
    ["/apple-touch-icon.png", 1_000],
  ]) {
    const response = await page.request.get(SITE + asset);
    expect(response.headers()["content-type"]).toBe("image/png");
    expect((await response.body()).length).toBeGreaterThan(size);
  }
});

test("the catalog is served at /catalog/catalog.json with the same bytes as /dist/catalog.json", async ({
  request,
}) => {
  const canonical = await request.get(SITE + "/catalog/catalog.json");
  expect(canonical.status()).toBe(200);
  const dist = await request.get(SITE + "/dist/catalog.json");
  expect(dist.status()).toBe(200);
  expect((await canonical.body()).equals(await dist.body())).toBe(true);
  expect(JSON.parse(await canonical.text()).version).toBe(version);
});

test("the docs pin the package version and make no accessibility conformance claim", async ({ page }) => {
  await page.goto(SITE + "/");
  const text = await page.locator("body").innerText();
  expect(text).toContain(`#v${version}`);
  expect(text).toContain(`Uniform Design v${version}`);
  expect(text).not.toMatch(/WCAG[^\n]{0,40}(compliant|conform|certified|axe-tested)/i);
});

test("one search: the sidebar has no filter, and its groups and current marker are the kit's", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE + "/components/");
  await page.evaluate(() => document.fonts.ready);
  // The header search is the one search ("/" reaches it: tests/docs-pages.spec.mjs).
  await expect(page.locator(".s-side form, .s-side input")).toHaveCount(0);
  await expect(page.locator("form.s-search").filter({ visible: true })).toHaveCount(1);
  await page.locator('.s-side a[href="#tags"]').click();
  await expect(page.locator('.s-side a[href="#tags"]')).toHaveAttribute("aria-current", "location");
  // The current item is the kit's marker, drawn by .u-nav at the shared thickness.
  const edge = await page
    .locator('.s-side a[href="#tags"]')
    .evaluate((a) => [
      getComputedStyle(a).borderInlineStartWidth,
      getComputedStyle(a).borderInlineStartStyle,
    ]);
  expect(edge).toEqual(["3px", "solid"]);
  // Every component belongs to one of the five component groups, named in the one flat level of the nav.
  await expect(page.locator(".s-side .u-group-label")).toContainText([
    "Foundations",
    "Actions",
    "Display",
    "Forms",
    "Overlays",
    "Media",
  ]);
});
test("on a phone, Contents opens a grouped sheet with the site search and replaces the chip rail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/components/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  await expect(page.locator(".s-side")).toBeHidden();
  const button = page.getByRole("link", { name: "Contents", exact: true });
  await expect(button).toBeVisible();
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Contents" });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".u-overlay__header")).toBeVisible();
  await expect(sheet.locator(".u-group-label")).toHaveCount(10); // Start, the flat groups and Reference
  // The one search: the same site search as the header, not a separate filter.
  const search = sheet.locator("form.s-search input");
  await expect(search).toHaveCount(1);
  await search.fill("listing status");
  await expect(sheet.locator("[role=option]").first()).toContainText("Tag and status");
  // Escape closes the results; a section link still closes the sheet and lands on the section.
  await search.press("Escape");
  await expect(sheet.locator(".s-results")).toBeHidden();
  await sheet.locator('a[href="#tags"]').click();
  await expect(sheet).not.toBeVisible();
  await expect
    .poll(() => page.locator("#tags > h2").evaluate((h) => h.getBoundingClientRect().top))
    .toBeLessThan(200);
});

test("color: five grouped rows of plain names with live ratios; token names stay out of sight until hover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE + "/components/#color");
  await expect(page.locator("#color .s-roles > h3")).toHaveText([
    "Page and text",
    "Borders",
    "Actions and links",
    "Status",
    "Charts",
  ]);
  const names = await page.locator("#color .s-roles .s-role__name").allTextContents();
  expect(names).toEqual(expect.arrayContaining(["Page background", "Body text", "Primary button", "Error"]));
  for (const name of names) expect(name, name).not.toMatch(/--u-|^u-/);
  // Container and scrim roles sit behind a closed disclosure.
  await expect(page.locator("#color details.s-advanced")).toHaveJSProperty("open", false);
  // The token is hidden until hover, then shown; copy carries it.
  const chip = page.locator("#color .s-role", { hasText: "Page background" });
  await expect(chip.locator(".s-role__token")).toBeHidden();
  await chip.hover();
  await expect(chip.locator(".s-role__token")).toHaveText("--u-color-surface");
  await expect(chip.locator("button[data-copy]")).toHaveAttribute("aria-label", "Copy --u-color-surface");
  // Text on its background states a real ratio: body text is solved to at least 4.5:1.
  const ratio = await page
    .locator("#color .s-role", { hasText: "Body text" })
    .locator(".s-role__ratio")
    .textContent();
  expect(parseFloat(ratio)).toBeGreaterThanOrEqual(4.5);
});

test("assets: a card per mark with a light/dark toggle, and one Download all", async ({ page, request }) => {
  await page.goto(SITE + "/components/#assets");
  const cards = page.locator("#assets .s-mark");
  expect(await cards.count()).toBe(3);
  const first = cards.first();
  await expect(first.locator(".s-mark__preview--light")).toBeVisible();
  await expect(first.locator(".s-mark__preview--dark")).toBeHidden();
  await first.locator("input[value=dark]").check({ force: true });
  await expect(first.locator(".s-mark__preview--dark")).toBeVisible();
  await expect(first.locator(".s-mark__preview--light")).toBeHidden();
  await expect(page.locator("#assets a[download]", { hasText: "Download all" })).toHaveCount(1);
  const zip = await request.get(SITE + "/uniform-marks.zip");
  expect(zip.status()).toBe(200);
  expect((await zip.body()).subarray(0, 4).toString("hex")).toBe("504b0304");
});

test("Install, Releases and Theme variables read as one plain line with the detail folded away", async ({
  page,
}) => {
  await page.goto(SITE + "/components/");
  await expect(page.locator("#install")).toContainText(
    "Install from the Git tag below. The npm package isn't published yet.",
  );
  const start = await page.locator("#install, #usage").allInnerTexts();
  expect(start.join("\n")).not.toMatch(/ADR|dist\/ is committed|nothing builds/);
  await page.goto(SITE + "/components/");
  const text = await page.locator("#releases, #theme").allInnerTexts();
  expect(text.join("\n")).not.toMatch(/ADR|dist\/ is committed|nothing builds/);
  await expect(page.locator("#releases details > summary")).toHaveText("Verify a download");
  await expect(page.locator("#releases details")).toHaveJSProperty("open", false);
  await expect(page.locator("#theme")).toContainText("Making your own brand? Use the Theme builder.");
  await expect(page.locator("#theme details")).toHaveJSProperty("open", false);
});

test("the first-use snippet works as a standalone consumer at phone width", async ({ page }) => {
  await page.goto(SITE + "/components/#usage");
  const source = await page.locator("#usage pre code").textContent();
  await page.route(SITE + "/format-starter/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/format-starter/") {
      await route.fulfill({ contentType: "text/html", body: source });
    } else {
      const response = await page.request.get(SITE + path.replace("/format-starter/design/", "/dist/"));
      expect(response.ok(), path).toBe(true);
      await route.fulfill({ response });
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/format-starter/");
  await expect(page).toHaveTitle("Your workspace");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    "width=device-width, initial-scale=1",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your workspace");
  const layout = await page.locator("main").evaluate((el) => ({
    padding: parseFloat(getComputedStyle(el).paddingInlineStart),
    pageWidth: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    docsClasses: [...document.querySelectorAll("[class]")].flatMap((node) =>
      [...node.classList].filter((name) => name.startsWith("s-")),
    ),
  }));
  expect(layout.padding).toBeGreaterThan(0);
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewport);
  expect(layout.docsClasses).toEqual([]);
});

test("the typography specimen is one Draftline listing header annotated with its tokens", async ({
  page,
}) => {
  await page.goto(SITE + "/components/#typography");
  const preview = page.locator("#typography .s-preview");
  await expect(preview).toContainText("$645,000");
  await expect(preview).toContainText("3 bd");
  await expect(preview).toContainText("1,400 sq ft");
  await expect(preview).toContainText("Pending");
  expect(await preview.locator(".s-specimen__token").count()).toBe(5);
  const tabular = await preview
    .locator(".u-card__price")
    .evaluate((el) => getComputedStyle(el).fontVariantNumeric);
  expect(tabular).toContain("tabular-nums");
});

test("demo content is Draftline data: no Example, Sample or placeholder wording outside the one note", async ({
  page,
}) => {
  await page.goto(SITE + "/components/");
  const found = await page.evaluate(() => {
    const word = /\b(example|sample|placeholder|lorem)s?\b|Jordan Rivera|Sam Lee/i;
    const out = [];
    for (const demo of document.querySelectorAll(".s-preview")) {
      const pieces = [demo.innerText];
      for (const el of demo.querySelectorAll("[aria-label], [alt], [placeholder], [title]"))
        for (const a of ["aria-label", "alt", "placeholder", "title"])
          if (el.getAttribute(a)) pieces.push(el.getAttribute(a));
      for (const text of pieces)
        if (word.test(text)) out.push(text.match(word)[0] + " in " + (demo.closest("section")?.id ?? "?"));
    }
    return out;
  });
  expect(found).toEqual([]);
  // One honesty note for the whole page, never repeated.
  const notes = await page
    .locator("main")
    .getByText(/Example data:/)
    .count();
  expect(notes).toBe(0);
  await page.goto(SITE + "/");
  expect(
    await page
      .locator("main")
      .getByText(/Example data:/)
      .count(),
  ).toBe(1);
});

// ---- The home: a promise, four self-playing demos and a finale ---------------------------------------------------
const DEMOS = ["run"];
const stageOf = (page, name) => page.locator(`[data-h-demo="${name}"] .h-demo__stage`);
const bringIn = async (page, name) => {
  await stageOf(page, name).scrollIntoViewIfNeeded();
};
const playToEnd = async (page, name) => {
  const demo = page.locator(`[data-h-demo="${name}"]`);
  await bringIn(page, name);
  await expect(demo).toHaveAttribute("data-h-state", "done", { timeout: 90000 });
  return demo;
};

test("the demo fills the main area with install under the brief and no visible page heading", async ({
  page,
  browserName,
  isMobile,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  await expect(page.locator("#h-run")).toBeVisible();
  await expect(page.locator("#get-started")).toBeVisible();
  await expect(page.locator('.h-kit-links a[href*="agent/"]')).toHaveCount(1);
  await expect(page.locator(".h-main canvas")).toHaveCount(0);
  await expect(page.locator(".h-stage-nav, #h-idea")).toHaveCount(0);
  const brief = await page.locator(".h-run__chat").boundingBox();
  const install = await page.locator("#get-started").boundingBox();
  expect(install.y).toBeGreaterThanOrEqual(brief.y + brief.height - 1);
  expect(Math.abs(install.x - brief.x)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  await page.mouse.move(800, 400);
  if (!(browserName === "webkit" && isMobile)) {
    await page.mouse.wheel(0, 300);
  }
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => document.body.scrollHeight <= innerHeight)).toBe(true);
  const links = page.getByRole("navigation", { name: "Developer resources" }).locator(".s-resource");
  await expect(links).toHaveCount(6);
  await expect(links.filter({ hasText: "Components" })).toHaveCount(1);
  await expect(links.filter({ hasText: "Playground" })).toHaveCount(1);
  expect(
    await links.evaluateAll((els) => els.every((el) => getComputedStyle(el).textDecorationLine === "none")),
  ).toBe(true);
});

test("examples are passive and preserve clear provenance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(SITE + "/");
  await expect(
    page.locator(".h-example-controls, [data-h-replay], [data-h-open], .h-demo__foot"),
  ).toHaveCount(0);
  await expect(page.locator('[data-h-demo="run"]')).toBeVisible();
  await expect(page.locator("[data-h-example], [data-h-example-src]")).toHaveCount(0);
  await expect(page.locator("[data-h-example-label]")).toContainText("30 October 2026");
  await expect(page.locator("[data-h-example-label]")).toContainText("Five scripted terminal-to-result");
});

test("the recorded demo stays above the aligned footer", async ({ page }) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(SITE + "/");
  const frame = await page.locator(".h-window").boundingBox();
  const stage = await page.locator("#h-run").boundingBox();
  const footer = await page.locator(".h-meta-footer").boundingBox();
  expect(frame.height).toBeGreaterThan(stage.height * 0.55);
  expect(frame.width).toBeGreaterThan(stage.width * 0.9);
  const brief = await page.locator(".h-run__chat").boundingBox();
  expect(brief.y).toBeGreaterThanOrEqual(frame.y + frame.height - 1);
  await expect(page.locator(".h-window__tabs .h-run__steps li")).toHaveCount(4);
  const stepRows = await page
    .locator(".h-run__steps li")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(stepRows).size).toBe(1);
  expect(frame.y + frame.height).toBeLessThanOrEqual(footer.y);
  const resources = await page
    .locator(".h-main .s-resource")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(resources).size).toBe(3);
  const controls = await page
    .locator(".h-start__install .s-code--single")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  expect(controls.length).toBe(1);
  expect(controls[0]).toBeGreaterThan(0);

  const release = await page.locator(".h-release-note").boundingBox();
  const licence = await page.locator(".h-licence").boundingBox();
  expect(Math.abs(release.y - licence.y)).toBeLessThan(2);
});

test("desktop reveals the preview drawer only for inspection and mobile keeps phase panes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  test.setTimeout(120000);
  await expect(page.locator(".h-term")).toBeVisible();
  await expect(page.locator(".h-run__view")).toBeHidden();
  await expect(page.locator(".h-preview-loading, .h-run__view .u-skeleton")).toHaveCount(0);
  await expect(page.locator(".h-preview-heading")).toBeHidden();
  const initialEditor = await page.locator(".h-term").boundingBox();
  const body = await page.locator(".h-window__body").boundingBox();
  expect(initialEditor.width).toBeGreaterThan(body.width * 0.95);
  await expect(page.locator('[data-h-demo="run"]')).toHaveAttribute("data-h-state", "checking", {
    timeout: 90000,
  });
  await expect(page.locator(".h-run__view")).toBeVisible();
  await expect
    .poll(() => page.locator(".h-run__view").evaluate((el) => getComputedStyle(el).transform))
    .toBe("none");
  const editor = await page.locator(".h-term").boundingBox();
  const preview = await page.locator(".h-run__view").boundingBox();
  expect(preview.x).toBeGreaterThanOrEqual(editor.x + editor.width - 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/");
  await expect(page.locator(".h-run__view")).toBeHidden();
});

test("terminal sessions leave time to read and inspect the UI before clearing", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  for (const name of DEMOS) {
    const demo = page.locator(`[data-h-demo="${name}"]`);
    await bringIn(page, name);
    await expect(demo).toHaveAttribute("data-h-state", "playing");
    const start = Date.now();
    await expect(demo).toHaveAttribute("data-h-state", "checking", { timeout: 90000 });
    const frame = page.frameLocator(".h-run__frame");
    await expect
      .poll(() => frame.locator("html").evaluate(() => document.scrollingElement.scrollTop), {
        timeout: 8000,
      })
      .toBeGreaterThan(20);
    await expect
      .poll(() => frame.locator("html").evaluate(() => document.scrollingElement.scrollTop), {
        timeout: 10000,
      })
      .toBeLessThan(5);
    await expect(demo).toHaveAttribute("data-h-state", "done", { timeout: 20000 });
    const seconds = (Date.now() - start) / 1000;
    expect(seconds, `${name} duration`).toBeGreaterThan(20);
    expect(seconds, `${name} duration`).toBeLessThan(90);
    await page.waitForTimeout(600);
    await expect(demo).toHaveAttribute("data-h-state", "done");
  }
  // Build with an agent: every step complete, the page built and its results.
  const run = page.locator('[data-h-demo="run"]');
  await expect(run.locator('.h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  await expect(run.locator(".h-run__steps [aria-current]")).toHaveCount(0);
  await expect(run.locator(".h-run__result")).toBeVisible();
  await expect(run.locator("iframe.h-run__frame")).toHaveAttribute("src", /runs\/document-upload\/$/);
  await expect(run.locator(".h-term")).toContainText("clear", { timeout: 12000 });
  await expect(run).toHaveAttribute("data-h-session", "1", { timeout: 10000 });
  await expect(run.locator(".h-term")).not.toContainText("npx design add file");
});

test("under reduced motion every demo shows its final state at once, with nothing to replay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(SITE + "/");
  expect(await page.locator("[data-h-step]").count()).toBe(0);
  await expect(page.locator("[data-h-replay]:visible")).toHaveCount(0);
  await expect(page.locator('[data-h-demo="run"] .h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  // The page it built loads when the reader gets there, not before.
  await bringIn(page, "run");
  await expect(page.locator("iframe.h-run__frame")).toHaveCount(1);
  await expect(page.locator('[data-h-demo="run"]')).toHaveAttribute("data-h-state", "done");
});

test("the home has no iframe or map on load: only the agent's page, after its demo plays", async ({
  page,
}) => {
  test.setTimeout(120000);
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  await page.waitForTimeout(1500);
  expect(await page.locator("iframe[src]").count()).toBe(0);
  expect(await page.locator("iframe[src]").count()).toBe(0);
  expect(await page.locator("canvas:not(.u-atmosphere)").count()).toBe(0);
  expect(
    requests.filter((url) => /maplibre|leaflet|tile|\.pbf|workflows\/previews|runs\//.test(url)),
  ).toEqual([]);
  await playToEnd(page, "run");
  expect(await page.locator("iframe[src]").count()).toBe(1);
  expect(await page.locator("iframe[src]").evaluateAll((f) => f.map((x) => x.getAttribute("src")))).toEqual([
    "runs/document-upload/",
  ]);
});

for (const width of [390, 768, 1440])
  for (const scheme of ["light", "dark"])
    test(`the home at ${width}px, ${scheme}: no sideways scroll and no text under 12px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(SITE + "/");
      await page.waitForTimeout(500);
      for (const name of DEMOS) await bringIn(page, name);
      await page.locator("#get-started").scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => {
        const found = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent.trim()) continue;
          const el = node.parentElement;
          if (!el || el.closest("script, style, noscript, .u-sr, [hidden]") || !el.checkVisibility())
            continue;
          const size = parseFloat(getComputedStyle(el).fontSize);
          if (size < 12)
            found.push(`${size}px ${el.tagName}.${el.className}: ${node.textContent.trim().slice(0, 30)}`);
        }
        return found;
      });
      expect(small).toEqual([]);
    });

test("a phone keeps the brief, terminal walkthrough and setup action reachable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/");
  await bringIn(page, "run");
  await expect(page.locator('[data-h-demo="run"] .h-window')).toBeVisible();
  await expect(page.locator(".h-window__tabs .h-run__steps li:visible")).toHaveCount(1);
  await expect(page.locator("#get-started .s-copy")).toBeVisible();
  const demoBox = await page.locator(".h-window").boundingBox();
  const resourcesBox = await page.locator(".h-kit-links").boundingBox();
  expect(resourcesBox.y).toBeGreaterThanOrEqual(demoBox.y + demoBox.height - 1);
  // Touch targets: every control is at least 44px.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll(".h-main a.u-button, .h-main button, .h-chapter__a, .h-palette")]
      .filter((el) => el.checkVisibility() && !el.closest("[inert]"))
      .map((el) => [el.className, Math.round(el.getBoundingClientRect().height)])
      .filter(([, h]) => h < 44),
  );
  expect(small).toEqual([]);
});

test("agent setup is linked from the developer resources rail", async ({ page }) => {
  await page.goto(SITE + "/");
  await expect(page.locator(".h-kit-links").getByRole("link", { name: "Agents" })).toHaveAttribute(
    "href",
    /agent\/?$/,
  );
});

test("the finale claims only what the package ships", async ({ page }) => {
  await page.goto(SITE + "/");
  await page.locator("#get-started").scrollIntoViewIfNeeded();
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const dir of ["dist", "cli", "mcp", "skills"]) expect(pkg.files).toContain(dir);
  expect(Object.keys(pkg.exports)).toEqual(
    expect.arrayContaining(["./design.css", "./tokens", "./theme", "./interactions"]),
  );
  expect(pkg.bin.design).toBe("cli/design.mjs");
  expect(pkg.license).toContain("Apache-2.0");
  expect(pkg.license).toContain("OFL-1.1");
  await expect(page.locator(".h-ships")).toHaveCount(0);
  await expect(page.locator(".h-licence")).toContainText("Apache-2.0");
  await expect(page.locator(".h-licence")).toContainText("OFL");
  await expect(page.locator(".h-licence a")).toHaveAttribute("href", "components/#licensing");
  await expect(page.locator("#get-started pre code").first()).toContainText(
    `github:UniformChicago/design#v${version}`,
  );
  await expect(page.locator(".h-kit-links").getByRole("link", { name: "Agents" })).toHaveAttribute(
    "href",
    /agent\/?$/,
  );
});

test("the page the agent built has page padding once it is shown", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  test.setTimeout(120000);
  await page.goto(SITE + "/");
  await playToEnd(page, "run");
  const run = page.frameLocator(".h-run__frame");
  await expect
    .poll(() => run.locator("main").evaluate((el) => parseFloat(getComputedStyle(el).paddingTop)))
    .toBeGreaterThanOrEqual(24);
  await expect
    .poll(() => run.locator("main").evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom)))
    .toBeGreaterThanOrEqual(24);
});

test("the theming section invites people into the builder", async ({ page }) => {
  await page.goto(SITE + "/components/#start-theme");
  const section = page.locator("#start-theme");
  await expect(section.getByRole("link", { name: /Make it unmistakably yours/ })).toHaveAttribute(
    "href",
    "../theme/",
  );
  await expect(section.locator("button")).toHaveCount(0);
  await expect(section.locator(".u-card")).toHaveCount(0);
});

test("callout variants fill the same example container", async ({ page }) => {
  await page.goto(SITE + "/components/#callouts");
  const widths = await page
    .locator("#callouts .s-preview > .u-callout")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(widths).toHaveLength(4);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
});

test("return-to-top control appears only after leaving the first viewport", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const back = page.locator(".s-top");
  await expect(back).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, window.innerHeight + 100));
  await expect(back).toBeVisible();
  await back.click();
  await expect(back).toBeHidden();
});

test("old home links forward to the components page, and the home links there", async ({ page }) => {
  // An id that moved: /#tags lands on /components/#tags, and the section is there.
  await page.goto(SITE + "/#tags");
  await expect(page).toHaveURL(/\/components\/#tags$/);
  await expect(page.locator("#tags")).toHaveCount(1);
  // An id that is the home's own (its install scene) is not forwarded.
  await page.goto(SITE + "/#get-started");
  await expect(page).toHaveURL(/\/#get-started$/);
  // The sections left the home, and the home links to the components page.
  expect(await page.locator("#tags, #licensing, .s-band").count()).toBe(0);
  await expect(page.getByRole("link", { name: "Components", exact: true }).first()).toHaveAttribute(
    "href",
    /^(\.\/)?components\/$/,
  );
  // A hash change inside the home forwards too (a pasted old link in the same tab).
  await page.evaluate(() => (location.hash = "#toast"));
  await expect(page).toHaveURL(/\/components\/#toast$/);
});

test("Components is absent from shared headers and remains reachable from the homepage kit links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE + "/");
  await page.locator(".h-kit-links .s-resource", { hasText: "Components" }).click();
  await expect(page).toHaveURL(/\/components\/$/);
  for (const path of ["/", "/components/", "/playground/", "/agent/", "/icons/"]) {
    await page.goto(SITE + path);
    await expect(page.locator(".u-shell-header .s-header-link")).toHaveCount(0);
  }
});

test("single-line commands share a vertical centre with the language and copy control", async ({ page }) => {
  for (const path of ["/", "/components/"]) {
    await page.goto(SITE + path);
    const row = page.locator(".s-code--single:visible").first();
    await expect(row.locator("button")).toBeVisible();
    const centres = await row.evaluate((el) =>
      [".s-code-bar span", "pre code", "button"].map((selector) => {
        const rect = el.querySelector(selector).getBoundingClientRect();
        return rect.y + rect.height / 2;
      }),
    );
    expect(Math.max(...centres) - Math.min(...centres)).toBeLessThanOrEqual(2);
  }
});
