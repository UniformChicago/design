import { test, expect } from "@playwright/test";
import { SITE, allowClipboard } from "./support/browser.mjs";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync, readdirSync } from "node:fs";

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
  "/workflows/",
  "/workflows/dashboard.html",
  "/workflows/workspace.html",
  "/workflows/states.html",
  "/workflows/map.html",
]) {
  test(`docs ${path}: zero axe violations, no horizontal scroll, no console errors`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const consoleError = (m) => m.type() === "error" && errors.push(m.text());
    page.on("console", consoleError);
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
  const docs = await shell("/");
  expect(docs.controls).toHaveLength(3);
  for (const path of ["/components/", "/playground/", "/agent/", "/workflows/", "/workflows/map.html"]) {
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
    const src = readFileSync(new URL(`../site/examples/${name}.html`, import.meta.url), "utf8").trimEnd();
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
  await expect(first).toHaveAttribute("data-copied", "true");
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

test("header switches between docs and Playground icons without changing button geometry", async ({
  page,
}) => {
  const link = page.locator(".s-pages a");
  // Measure once the page has settled: fonts loaded and the shell script done, so only the switch itself
  // could move the button.
  const settled = async () => {
    await page.waitForLoadState("load");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    return link.boundingBox();
  };
  await page.goto(SITE + "/components/");
  const before = await settled();
  const docsIcon = await link.innerHTML();
  for (let press = 0; press < 3; press++) {
    await page.getByRole("link", { name: "Playground", exact: true }).click();
    await expect(link).toHaveAttribute("aria-label", "Documentation");
    expect(await link.innerHTML()).not.toBe(docsIcon);
    expect(await settled()).toEqual(before);
    await page.getByRole("link", { name: "Documentation", exact: true }).click();
    await expect(link).toHaveAttribute("aria-label", "Playground");
    expect(await link.innerHTML()).toBe(docsIcon);
    expect(await settled()).toEqual(before);
  }
});

test("every docs page carries link-preview tags whose image and icon resolve", async ({ page }) => {
  for (const path of ["/", "/playground/", "/agent/", "/workflows/map.html"]) {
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
  expect(await cards.count()).toBe(4);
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
  expect((await page.locator("#usage pre code").innerText()).trim().split("\n").length).toBeLessThanOrEqual(
    9,
  );
  await page.goto(SITE + "/components/");
  const text = await page.locator("#releases, #theme").allInnerTexts();
  expect(text.join("\n")).not.toMatch(/ADR|dist\/ is committed|nothing builds/);
  await expect(page.locator("#releases details > summary")).toHaveText("Verify a download");
  await expect(page.locator("#releases details")).toHaveJSProperty("open", false);
  await expect(page.locator("#theme")).toContainText("Making your own brand? Use the Theme builder.");
  await expect(page.locator("#theme details")).toHaveJSProperty("open", false);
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
const DEMOS = ["find", "deal", "brand", "run"];
const stageOf = (page, name) => page.locator(`[data-h-demo="${name}"] .h-demo__stage`);
const bringIn = (page, name) =>
  page.evaluate((n) => {
    const stage = document.querySelector(`[data-h-demo="${n}"] .h-demo__stage`);
    scrollTo(0, scrollY + stage.getBoundingClientRect().top - 120);
  }, name);
const playToEnd = async (page, name) => {
  const demo = page.locator(`[data-h-demo="${name}"]`);
  await bringIn(page, name);
  await expect(demo).toHaveAttribute("data-h-state", "done", { timeout: 15000 });
  return demo;
};

test("the home is a promise, four demos and a finale, scrolling normally", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  await expect(page.locator("h1")).toContainText("Uniform Design");
  await expect(page.locator(".h-hero__promise")).toHaveText(
    "The design system for real estate products built with coding agents.",
  );
  expect(await page.locator("[data-h-scene]").evaluateAll((s) => s.map((e) => e.id))).toEqual([
    "h-promise",
    "h-find",
    "h-deal",
    "h-theme",
    "h-run",
    "get-started",
  ]);
  expect(await page.locator("#tags, #licensing, .s-band, .s-side").count()).toBe(0);
  // No pinned scenes, scroll scrubbing, step lists on scroll or scroll snap.
  expect(await page.locator("[data-h-pinned], [data-h-steps], [data-h-steps-list]").count()).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)).toBe("none");
  // Each chapter: one headline, one short line, one deep link.
  const links = await page
    .locator(".h-chapter")
    .evaluateAll((chapters) =>
      chapters.map((c) => [
        c.querySelectorAll("h2").length,
        c.querySelectorAll(".h-chapter__copy a").length,
        c.querySelector(".h-chapter__copy a").getAttribute("href"),
      ]),
    );
  expect(links).toEqual([
    [1, 1, "playground/#map-list"],
    [1, 1, "playground/#status-dashboard"],
    [1, 1, "theme/"],
    [1, 1, "agent/"],
  ]);
  // No numbering, exclamation marks or trailing periods on short captions.
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\b0\d \//);
  expect(text).not.toContain("!");
  expect(
    await page
      .locator(".h-chapter__line, .h-demo__result")
      .evaluateAll((els) => els.filter((e) => /\.\s*$/.test(e.textContent)).length),
  ).toBe(0);
  // The first demo rises into the first screen.
  const box = await stageOf(page, "find").boundingBox();
  expect(box.y).toBeLessThan(900 - 150);
});

test("arrow keys and page keys move between chapters, but not inside fields", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  const rail = page.locator("[data-h-rail]");
  await expect(rail).toBeVisible();
  await expect(rail.locator('a[aria-current="step"]')).toHaveAttribute("href", "#h-promise");
  const tops = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-h-scene]")].map((s) =>
        Math.round(s.getBoundingClientRect().top + scrollY - 64),
      ),
    );
  await page.locator("body").press("ArrowDown");
  const [, find] = await tops();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(find);
  await page.locator("body").press("PageDown");
  const [, , deal] = await tops();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(deal);
  await page.locator("body").press("ArrowUp");
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(find);
  await expect(rail.locator('a[aria-current="step"]')).toHaveAttribute("href", "#h-find");
  // A radio group keeps the arrow keys.
  await page.locator("#h-theme").scrollIntoViewIfNeeded();
  await page.locator('input[name="h-palette"]').first().focus();
  const before = await page.evaluate(() => scrollY);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test("each demo plays once to a readable final state in four to eight seconds, then stays", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  for (const name of DEMOS) {
    const demo = page.locator(`[data-h-demo="${name}"]`);
    await expect(demo).toHaveAttribute("data-h-state", "idle");
    await expect(demo).toHaveAttribute("data-h-step", "0");
    await bringIn(page, name);
    await expect(demo).toHaveAttribute("data-h-state", "playing");
    const start = Date.now();
    await expect(demo).toHaveAttribute("data-h-state", "done", { timeout: 15000 });
    const seconds = (Date.now() - start) / 1000;
    expect(seconds, `${name} duration`).toBeGreaterThan(3.5);
    expect(seconds, `${name} duration`).toBeLessThan(8.5);
    await page.waitForTimeout(600);
    await expect(demo).toHaveAttribute("data-h-state", "done");
  }
  // Find a home: five homes narrowed to two, one saved, the result is real text.
  const find = page.locator('[data-h-demo="find"]');
  await expect(find.locator(".h-find__count > span:visible")).toHaveText("2 homes match");
  await expect(find.locator(".h-find__cards > li:visible")).toHaveCount(2);
  await expect(find.locator("[data-h-save]")).toHaveAttribute("aria-pressed", "true");
  await expect(find.locator(".h-find__saved")).toBeVisible();
  // Move the deal forward: the offer is accepted, the step list advanced, the documents are open.
  const deal = page.locator('[data-h-demo="deal"]');
  await expect(deal.locator(".h-swap .u-tag:visible")).toHaveText("Accepted");
  await expect(deal.locator('.u-step-list [aria-current="step"]')).toHaveText("Inspection");
  await expect(deal.locator('.u-step-list [data-u-complete="true"]')).toHaveText("Offer");
  await expect(deal.locator("details")).toHaveJSProperty("open", true);
  expect(
    await deal
      .locator('.u-step-list [aria-current="step"]')
      .evaluate((el) => el.style.getPropertyValue("--u-step-progress")),
  ).toBe("0.4");
  await expect(deal.locator(".u-activity li:visible")).toHaveCount(2);
  // Make it yours: it ends on the first brand, with measured contrast and a file size.
  const brand = page.locator('[data-h-demo="brand"]');
  await expect(brand.locator('input[value="uniform"]')).toBeChecked();
  await expect(brand.locator('[data-h-ratio="button"]')).toHaveText(/\d+\.\d:1/);
  await expect(brand.locator("[data-h-size]")).toContainText("KB");
  // Build with an agent: every step complete, the page built and its results.
  const run = page.locator('[data-h-demo="run"]');
  await expect(run.locator('.h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  await expect(run.locator(".h-run__steps [aria-current]")).toHaveCount(0);
  await expect(run.locator(".h-run__result")).toBeVisible();
  await expect(run.locator("iframe.h-run__frame")).toHaveAttribute("src", /runs\/document-upload\/$/);
  // The replay line says what it is.
  const label = run.locator(".h-run__label");
  await expect(label).toContainText("Replay of a recorded run");
  await expect(label).toContainText("30 October 2026");
  await expect(label).toContainText("Claude Sonnet 5.5");
  await expect(label).toContainText("about 4 minutes, replayed in 7 seconds");
  // The tally counts the demos watched to the end.
  await page.locator("#get-started").scrollIntoViewIfNeeded();
  await expect(page.locator("[data-h-tally-line]")).toHaveText("You watched all 4 demos");
  await expect(page.locator(".h-tally__marks a[data-h-done]")).toHaveCount(4);
});

test("the arrival of the homes uses the kit's loading(): busy while skeletons show, then cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  const find = page.locator('[data-h-demo="find"]');
  const region = find.locator("[data-u-region]");
  await bringIn(page, "find");
  await expect(region).toHaveAttribute("aria-busy", "true");
  await expect(region.locator(".u-skeleton").first()).toBeVisible();
  await expect(find.locator(".h-find__cards > li:visible")).toHaveCount(0);
  await expect(region).not.toHaveAttribute("aria-busy", "true", { timeout: 4000 });
  await expect(find.locator(".h-find__cards > li:visible")).toHaveCount(5);
});

test("Replay restarts a demo and says so", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  const demo = await playToEnd(page, "deal");
  const replay = demo.locator("[data-h-replay]");
  await expect(replay).toBeVisible();
  await expect(replay).toContainText("Replay");
  await replay.click();
  await expect(page.locator("#s-status")).toHaveText("Replaying");
  await expect(demo.locator(".h-swap .u-tag:visible")).toHaveText("Pending");
  await expect(demo.locator("details")).toHaveJSProperty("open", false);
  await bringIn(page, "deal");
  await expect(demo).toHaveAttribute("data-h-state", "done", { timeout: 15000 });
  await expect(demo.locator(".h-swap .u-tag:visible")).toHaveText("Accepted");
});

test("touching the palettes ends the brand cycle and the choice stays", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  const demo = page.locator('[data-h-demo="brand"]');
  await bringIn(page, "brand");
  await expect(demo).toHaveAttribute("data-h-state", "playing");
  await demo.locator(".h-palette", { hasText: "Prairie" }).click();
  await expect(demo).toHaveAttribute("data-h-state", "stopped");
  await page.waitForTimeout(3500);
  await expect(demo.locator('input[value="prairie"]')).toBeChecked();
  await expect(demo.locator(".h-spec").first()).toHaveAttribute("data-u-brand", "prairie");
  await expect(demo.locator("[data-h-file]")).toHaveText("prairie");
});

test("a demo pauses when it leaves the screen and finishes when it returns", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  const demo = page.locator('[data-h-demo="brand"]');
  await bringIn(page, "brand");
  await expect(demo).toHaveAttribute("data-h-state", "playing");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(demo).toHaveAttribute("data-h-state", "paused");
  const step = await demo.getAttribute("data-h-step");
  await page.waitForTimeout(2500);
  expect(await demo.getAttribute("data-h-step")).toBe(step);
  await playToEnd(page, "brand");
});

test("under reduced motion every demo shows its final state at once, with nothing to replay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(SITE + "/");
  expect(await page.locator("[data-h-step]").count()).toBe(0);
  await expect(page.locator("[data-h-replay]:visible")).toHaveCount(0);
  await expect(page.locator(".h-find__count > span:visible")).toHaveText("2 homes match");
  await expect(page.locator('[data-h-demo="deal"] details')).toHaveJSProperty("open", true);
  await expect(page.locator('[data-h-demo="run"] .h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  await expect(page.locator("[data-h-type]").first()).toHaveValue("brick");
  // The page it built loads when the reader gets there, not before.
  expect(page.frames().length).toBe(1);
  await bringIn(page, "run");
  await expect(page.locator("iframe.h-run__frame")).toHaveCount(1);
  await expect(page.locator('[data-h-demo="run"]')).toHaveAttribute("data-h-state", "done");
});

test("the home has no iframe or map on load: only the agent's page, after its demo plays", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  await page.waitForTimeout(1500);
  expect(page.frames().length).toBe(1);
  expect(await page.locator("iframe").count()).toBe(0);
  expect(await page.locator("canvas:not(.u-atmosphere)").count()).toBe(0);
  expect(
    requests.filter((url) => /maplibre|leaflet|tile|\.pbf|workflows\/previews|runs\//.test(url)),
  ).toEqual([]);
  await playToEnd(page, "run");
  expect(page.frames().length).toBe(2);
  expect(await page.locator("iframe").evaluateAll((f) => f.map((x) => x.getAttribute("src")))).toEqual([
    "runs/document-upload/",
  ]);
});

test("the hero atmosphere rests while it is off screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(SITE + "/");
  await expect(page.locator("#atmosphere")).not.toHaveAttribute("data-h-away", "");
  await page.locator("#h-run").scrollIntoViewIfNeeded();
  await expect(page.locator("#atmosphere")).toHaveAttribute("data-h-away", "");
  await page.locator("#get-started").scrollIntoViewIfNeeded();
  await expect(page.locator("#atmosphere")).toHaveAttribute("data-h-away", "");
});

for (const width of [390, 768, 1440])
  for (const scheme of ["light", "dark"])
    test(`the home at ${width}px, ${scheme}: no sideways scroll and no text under 12px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(SITE + "/");
      await page.waitForTimeout(500);
      for (const name of DEMOS) await stageOf(page, name).scrollIntoViewIfNeeded();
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

test("a phone gets its own composition: one filters button, a swipe row, one specimen, no console", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SITE + "/");
  const find = page.locator('[data-h-demo="find"]');
  await expect(find.locator(".h-find__filters")).toBeVisible();
  await expect(find.locator(".h-find__price")).toBeHidden();
  expect(await find.locator(".h-find__cards").evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
  await expect(page.locator('[data-h-demo="brand"] .h-spec:visible')).toHaveCount(1);
  await expect(page.locator('[data-h-demo="run"] .h-window')).toBeHidden();
  await expect(page.locator('[data-h-demo="deal"] .h-deal__actions .u-button')).toBeVisible();
  // Touch targets: every control is at least 44px.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll(".h-main a.u-button, .h-main button, .h-chapter__a, .h-palette")]
      .filter((el) => el.checkVisibility() && !el.closest("[inert]"))
      .map((el) => [el.className, Math.round(el.getBoundingClientRect().height)])
      .filter(([, h]) => h < 44),
  );
  expect(small).toEqual([]);
});

test("the agent picker offers only the documented setups, with the documented commands", async ({ page }) => {
  await page.goto(SITE + "/");
  const tabs = page.locator("#h-run .u-tabs");
  await expect(tabs.getByRole("tab")).toHaveText(["Claude Code", "Any agent that reads AGENTS.md"]);
  const docs = readFileSync(new URL("../docs/agents.md", import.meta.url), "utf8");
  const commands = [
    "claude plugin marketplace add /path/to/design",
    "claude plugin install uniform-design@uniform-design",
    "node /path/to/design/mcp/stdio.mjs",
  ];
  for (const command of commands) expect(docs, command).toContain(command);
  const shown = (await tabs.locator("pre code").allTextContents()).join("\n");
  for (const command of commands) expect(shown, command).toContain(command);
});

test("the finale claims only what the package ships", async ({ page }) => {
  await page.goto(SITE + "/");
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const dir of ["dist", "cli", "mcp", "skills"]) expect(pkg.files).toContain(dir);
  expect(Object.keys(pkg.exports)).toEqual(
    expect.arrayContaining(["./design.css", "./tokens", "./theme", "./interactions"]),
  );
  expect(pkg.bin.design).toBe("cli/design.mjs");
  expect(pkg.license).toContain("Apache-2.0");
  expect(pkg.license).toContain("OFL-1.1");
  expect(await page.locator(".h-ships strong").allTextContents()).toEqual([
    "CSS",
    "Behaviors",
    "Tokens",
    "Theme engine",
    "Command line",
    "MCP server",
    "Agent skill",
  ]);
  await expect(page.locator(".h-licence")).toContainText("Apache-2.0");
  await expect(page.locator(".h-licence")).toContainText("OFL");
  await expect(page.locator(".h-licence")).toContainText("all rights reserved");
  await expect(page.locator("#get-started pre code").first()).toContainText(
    `github:UniformChicago/design#v${version}`,
  );
  await expect(page.locator(".h-next li")).toHaveCount(3);
});

test("the page the agent built has page padding once it is shown", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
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

test("the built page opens in a dialog on the home, and the reader stays there", async ({ page }) => {
  await page.goto(SITE + "/");
  await page.locator("[data-h-open]").scrollIntoViewIfNeeded();
  await page.locator("[data-h-open]").click();
  const dialog = page.getByRole("dialog", { name: "The page the agent built" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(dialog.locator("iframe")).toHaveAttribute("src", /runs\/document-upload\/$/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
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
  await expect(page.getByRole("link", { name: "Browse components" }).first()).toHaveAttribute(
    "href",
    "components/",
  );
  // A hash change inside the home forwards too (a pasted old link in the same tab).
  await page.evaluate(() => (location.hash = "#toast"));
  await expect(page).toHaveURL(/\/components\/#toast$/);
});

test("the header links to the components page and marks it current there", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE + "/");
  const link = page.locator(".u-shell-header .s-header-link");
  await expect(link).toHaveText("Components");
  await expect(link).not.toHaveAttribute("aria-current", /.*/);
  await link.click();
  await expect(page).toHaveURL(/\/components\/$/);
  await expect(page.locator(".u-shell-header .s-header-link")).toHaveAttribute("aria-current", "page");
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
