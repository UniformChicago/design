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
// The marker is the ::before of the host: a polygon clip filled with the role color, no text character.
const glyph = (locator) =>
  locator.evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    return { content: s.content, clip: s.clipPath, fill: s.backgroundColor, width: s.width };
  });
const NO_TEXT = /^(""|none|normal)$/;

test.describe("status markers", () => {
  test("each callout variant draws its own marker shape in its role color, with no text character", async ({
    page,
  }) => {
    await openKit(page, callouts);
    const marks = await Promise.all(
      ["", "--success", "--warning", "--danger"].map((v) =>
        glyph(page.locator(v ? `.u-callout${v}` : ".u-callout:not([class*='--'])")),
      ),
    );
    for (const mark of marks) {
      expect(mark.content).toMatch(NO_TEXT);
      expect(mark.clip).toMatch(/polygon/);
    }
    expect(new Set(marks.map((m) => m.clip)).size).toBe(4);
    expect(new Set(marks.map((m) => m.fill)).size).toBe(4);
  });

  test("a status tag is a ledger tag: hairline, role-colored inline-start edge, line marker, plain label", async ({
    page,
  }) => {
    await openKit(page, tags);
    const plain = page.locator(".u-tag:not([class*='--'])").first();
    expect((await glyph(plain)).content).toBe("none");
    expect((await glyph(plain)).clip).toBe("none");
    const read = (locator) =>
      locator.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          start: [s.borderInlineStartWidth, s.borderInlineStartColor],
          others: [s.borderInlineEndWidth, s.borderTopWidth, s.borderBottomWidth],
          fill: s.backgroundColor,
          text: s.color,
          font: s.fontFamily,
          transform: s.textTransform,
          radius: s.borderTopLeftRadius,
        };
      });
    const base = await read(plain);
    expect(base.start[0]).toBe("1px");
    const edges = new Set();
    for (const variant of ["ok", "warn", "danger", "info"]) {
      const tag = page.locator(`.u-tag--${variant}`).first();
      const mark = await glyph(tag);
      expect(mark.content, variant).toMatch(NO_TEXT);
      expect(mark.clip, variant).toMatch(/polygon/);
      const own = await read(tag);
      // The 2px edge is on the inline start only; the other sides are the hairline.
      expect(own.start[0], variant).toBe("2px");
      expect(own.others, variant).toEqual(["1px", "1px", "1px"]);
      // The edge and the marker are the status color; the surface, label color, font and radius are the plain tag's.
      expect(own.start[1], variant).toBe(mark.fill);
      expect(own.fill, variant).toBe(base.fill);
      expect(own.text, variant).toBe(base.text);
      expect(own.font, variant).toBe(base.font);
      expect(own.font, variant).not.toMatch(/mono/i);
      expect(own.transform, variant).toBe("none");
      expect(own.radius, variant).toBe(base.radius);
      edges.add(own.start[1]);
    }
    expect(edges.size).toBe(4);
    // The words, not the marker, are the accessible name.
    await expect(page.locator(".u-tag--ok")).toHaveText("Active");
    // Every status tag is as tall as the others.
    const heights = await page
      .locator(".u-tag")
      .evaluateAll((all) => all.map((tag) => Math.round(tag.getBoundingClientRect().height)));
    expect(new Set(heights.slice(1)).size, String(heights)).toBe(1);
  });

  test("the edge moves to the right in right-to-left text", async ({ page }) => {
    await openKit(page, `<div dir="rtl">${tags}</div>`);
    const sides = await page
      .locator(".u-tag--danger")
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.borderRightWidth, s.borderLeftWidth];
      });
    expect(sides).toEqual(["2px", "1px"]);
  });

  test("the failed empty state's heading carries the danger marker", async ({ page }) => {
    await openKit(page, empty);
    const mark = await glyph(page.locator(".u-empty--failure .u-heading"));
    expect(mark.clip).toMatch(/polygon/);
    expect(mark.content).toMatch(NO_TEXT);
    expect((await glyph(page.locator(".u-empty:not(.u-empty--failure) .u-heading"))).clip).toBe("none");
  });

  test("forced colors: the border stays, the edge turns to the highlight color, the marker keeps its shape", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "forced colors is emulated in Chromium");
    await page.emulateMedia({ forcedColors: "active" });
    await openKit(page, callouts + tags);
    const danger = await page.locator(".u-tag--danger").evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      const own = getComputedStyle(el);
      return {
        clip: s.clipPath,
        fill: s.backgroundColor,
        border: own.borderTopColor,
        edge: own.borderInlineStartColor,
        edgeWidth: own.borderInlineStartWidth,
        page: getComputedStyle(document.body).backgroundColor,
      };
    });
    expect(danger.clip).toMatch(/polygon/);
    expect(danger.fill).not.toBe(danger.page);
    expect(danger.border).not.toBe(danger.page);
    expect(danger.edge).not.toBe(danger.page);
    expect(parseFloat(danger.edgeWidth)).toBeGreaterThanOrEqual(3);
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
    const open = page.getByRole("button", { name: "Review offer" });
    await open.focus();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: "Accept this offer?" });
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
    await page.getByRole("button", { name: "Review offer" }).click();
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
    const menu = page.getByRole("menu", { name: "Listing actions" });
    await expect(menu).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Review offer" })).toBeFocused();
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
        .getByRole("menuitem", { name: "Review offer" })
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
      await page.locator("[data-u-arrive]").evaluateAll(async (nodes) => {
        await Promise.all(
          nodes
            .flatMap((node) => node.getAnimations({ subtree: true }))
            .map((animation) => animation.finished.catch(() => {})),
        );
      });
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
    // The arrive demo fades its rows in on load; audit the settled colors, not a mid-fade blend.
    await page.emulateMedia({ reducedMotion: "reduce" });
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
