import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { example, openKit, axe, fitsWidth, smallestTarget, CSP } from "../support/nav-feedback.mjs";

// Feedback: status markers on callouts, tags and the failed empty state (shape and glyph, never color
// alone, kept in forced colors), the confirmation dialog, identity and panel long content, the context
// menu's depth, and family-wide checks: increased contrast, 200% and 400% zoom, a strict CSP.
const site = (name) => readFileSync(new URL(`../../site/examples/${name}.html`, import.meta.url), "utf8");
const callouts = site("callouts");
const tags = site("tags");
const empty = site("empty");
const dialog = site("dialog");
const identity = site("identity");
const panels = site("panels");
const contextMenu = site("context-menu");
const glyph = (locator) =>
  locator.evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    return { content: s.content, clip: s.clipPath, radius: s.borderTopLeftRadius };
  });

test.describe("status markers", () => {
  test("each callout variant draws its own marker shape and glyph", async ({ page }) => {
    await openKit(page, callouts);
    const marks = await Promise.all(
      ["", "--success", "--warning", "--danger"].map((v) =>
        glyph(page.locator(v ? `.u-callout${v}` : ".u-callout:not([class*='--'])")),
      ),
    );
    expect(marks[0].content).toMatch(/"i"/);
    expect(marks[1].content).toMatch(/"✓"/);
    expect(marks[2].content).toMatch(/"!"/);
    expect(marks[3].content).toMatch(/"×"/);
    expect(marks[2].clip).toMatch(/polygon/);
    expect(marks[3].clip).toMatch(/polygon/);
    expect(marks[2].clip).not.toBe(marks[3].clip);
  });

  test("a status tag carries its marker; a plain tag has none", async ({ page }) => {
    await openKit(page, tags);
    expect((await glyph(page.locator(".u-tag:not([class*='--'])"))).content).toBe("none");
    const expected = { ok: /✓/, warn: /!/, danger: /×/, info: /"i"/ };
    for (const [variant, content] of Object.entries(expected))
      expect((await glyph(page.locator(`.u-tag--${variant}`))).content).toMatch(content);
    // The words, not the glyph, are the accessible name.
    await expect(page.locator(".u-tag--ok")).toHaveText("Final");
    // Every status tag is as tall as the others: the triangle's glyph offset stays inside its marker.
    const heights = await page
      .locator(".u-tag")
      .evaluateAll((all) => all.map((tag) => Math.round(tag.getBoundingClientRect().height)));
    expect(new Set(heights.slice(1)).size, String(heights)).toBe(1);
  });

  test("the failed empty state's heading carries the danger marker", async ({ page }) => {
    await openKit(page, empty);
    expect((await glyph(page.locator(".u-empty--failure .u-heading"))).content).toMatch(/×/);
    expect((await glyph(page.locator(".u-empty:not(.u-empty--failure) .u-heading"))).content).toBe("none");
  });

  test("forced colors: the markers keep their shape and draw in system colors", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "forced colors is emulated in Chromium");
    await page.emulateMedia({ forcedColors: "active" });
    await openKit(page, callouts + tags);
    const danger = await page.locator(".u-tag--danger").evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      return [s.clipPath, s.backgroundColor, s.color];
    });
    expect(danger[0]).toMatch(/polygon/);
    expect(danger[1]).not.toBe(danger[2]);
    expect(
      await page.locator(".u-callout--warning").evaluate((el) => getComputedStyle(el, "::before").clipPath),
    ).toMatch(/polygon/);
  });
});

test.describe("dialog", () => {
  test("opens modal on the least destructive action, traps focus, Escape cancels and focus returns", async ({
    page,
  }) => {
    await openKit(page, dialog);
    const open = page.getByRole("button", { name: "Review action" });
    await open.focus();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: "Confirm sample action" });
    await expect(modal).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    expect(await axe(page)).toEqual([]);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("on a narrow screen the actions stack at full width, in source order", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openKit(page, dialog);
    await page.getByRole("button", { name: "Review action" }).click();
    const [cancel, confirm] = await Promise.all([
      page.getByRole("button", { name: "Cancel" }).boundingBox(),
      page.getByRole("button", { name: "Confirm" }).boundingBox(),
    ]);
    expect(confirm.y).toBeGreaterThan(cancel.y);
    expect(Math.abs(confirm.width - cancel.width)).toBeLessThan(1);
    expect(await fitsWidth(page)).toBe(true);
  });
});

test.describe("long content", () => {
  test("identity, panel, tag and callout keep a long unbroken word inside a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const word = "Supercalifragilisticexpialidocious".repeat(4);
    await openKit(
      page,
      identity.replace("Example contact", word) +
        panels.replace("A surface for grouped content.", word) +
        `<span class="u-tag u-tag--ok">${word}</span>` +
        `<p class="u-callout u-callout--warning">${word}</p>`,
    );
    expect(await fitsWidth(page)).toBe(true);
  });
});

test.describe("context menu", () => {
  const scripts = ["strings.js", "interactions.js", "context-menu.js"];
  const mount = (page) => page.evaluate(() => UniformContextMenu.mount(document));

  test("keyboard: Shift+F10 opens it on the first item, arrows move, Tab closes it", async ({ page }) => {
    await openKit(page, contextMenu, { scripts });
    await mount(page);
    const trigger = page.getByRole("button", { name: "Open actions" });
    await trigger.focus();
    await page.keyboard.press("Shift+F10");
    const menu = page.getByRole("menu", { name: "Example actions" });
    await expect(menu).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Review sample" })).toBeFocused();
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press("Tab");
    await expect(menu).toBeHidden();
  });

  test("on a coarse pointer its items are at least 44px tall", async ({ page }, info) => {
    test.skip(!info.project.use.hasTouch, "coarse pointer projects");
    await openKit(page, contextMenu, { scripts });
    await mount(page);
    await page.getByRole("button", { name: "Open actions" }).click();
    expect((await smallestTarget(page.getByRole("menuitem"))).height).toBeGreaterThanOrEqual(44);
  });

  test("forced colors: the focused item is outlined", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "forced colors is emulated in Chromium");
    await page.emulateMedia({ forcedColors: "active" });
    await openKit(page, contextMenu, { scripts });
    await mount(page);
    await page.getByRole("button", { name: "Open actions" }).focus();
    await page.keyboard.press("Shift+F10");
    expect(
      await page
        .getByRole("menuitem", { name: "Review sample" })
        .evaluate((el) => getComputedStyle(el).outlineStyle),
    ).toBe("solid");
  });
});

// Every example of the family on one page.
const family = () =>
  [
    example("navbar"),
    example("breadcrumbs"),
    example("tabs"),
    example("pagination"),
    example("popover"),
    example("tooltip"),
    example("sheet"),
    example("skeleton"),
    example("progress"),
    callouts,
    tags,
    empty,
    identity,
    panels,
  ].join("\n");

test.describe("family", () => {
  for (const theme of ["dark", "light"])
    test(`increased contrast is axe clean in the ${theme} theme`, async ({ page }) => {
      await openKit(page, family(), { theme, contrast: "more" });
      expect(await axe(page)).toEqual([]);
    });

  for (const [zoom, width] of [
    ["200%", 640],
    ["400%", 320],
  ])
    test(`${zoom} zoom (${width} css px): nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openKit(page, family());
      expect(await fitsWidth(page)).toBe(true);
    });

  test("right to left: nothing scrolls sideways and axe is clean", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openKit(page, family(), { dir: "rtl", lang: "ar" });
    expect(await fitsWidth(page)).toBe(true);
    expect(await axe(page)).toEqual([]);
  });

  // The header, a glass tab list and a glass sheet at peek carry no muted text (the glass rule).
  for (const mode of ["light", "dark"])
    test(`no muted text on the family's glass surfaces in ${mode} mode`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await openKit(
        page,
        example("navbar") +
          example("tabs").replace(
            'data-u-tabs-label="Listing details">',
            'data-u-tabs-label="Listing details"><div class="u-tabs__list u-glass"></div>',
          ) +
          example("sheet").replace('class="u-sheet"', 'class="u-sheet u-glass"'),
        { theme: mode },
      );
      await page.evaluate(() => UniformInteractions.sheet(document.getElementById("sheet-filters")));
      await expect(page.locator("#sheet-filters")).toHaveAttribute("data-u-state", "peek");
      await page.locator(".u-navbar__toggle").click();
      await expect(page.locator(".u-navbar__list")).toBeVisible();
      const found = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.color = "var(--u-color-on-surface-muted)";
        document.body.append(probe);
        const muted = getComputedStyle(probe).color;
        const out = [];
        for (const host of document.querySelectorAll(".u-glass, .u-shell-header"))
          for (const el of [host, ...host.querySelectorAll("*")]) {
            const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
            if (hasText && getComputedStyle(el).color === muted) out.push(`${el.className || el.localName}`);
          }
        return out;
      });
      expect(found).toEqual([]);
    });

  test("under a strict CSP the family mounts and runs with no violation and no error", async ({ page }) => {
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await openKit(page, family(), { head: CSP, mount: false });
    await page.evaluate(() => {
      globalThis.violations = [];
      document.addEventListener("securitypolicyviolation", (e) => violations.push(e.violatedDirective));
      UniformInteractions.mount(document);
    });
    await page.getByRole("tab", { name: "Costs" }).click();
    await page.getByRole("button", { name: "About this price" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "Filters" }).click();
    await page.keyboard.press("Escape");
    await page.evaluate(() => UniformInteractions.toast("Saved.", { undo: () => {} }));
    await expect(page.locator(".u-toast")).toHaveCount(1);
    expect(await page.evaluate(() => [violations, globalThis.UniformErrors ?? []])).toEqual([[], []]);
    expect(errors).toEqual([]);
  });
});
