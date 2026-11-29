import { test, expect } from "@playwright/test";
import {
  SITE,
  allowClipboard,
  finger,
  pressedRules,
  showPhoneList,
  scrollToDismissed,
  stickyHoverRules,
  tabKey,
} from "./support/browser.mjs";

// Native feel: finger-tracking sheets, long-press menus, pressed states, focus, scroll lock and feedback.
// Real touch drags run only in Chromium (CDP touch events become native scrolling there). WebKit and Firefox
// keep portable checks; what only a device can verify is listed in the build report.
const map = SITE + "/playground/examples/map-list.html";
const phone = { width: 390, height: 844 };
const testMapStyle = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#14212b" } }],
};
test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
  );
});
const realTouch = (info) => info.project.name === "mobile";
const rect = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());

test.describe("finger-tracking sheets", () => {
  test("the property details sheet follows the finger, reverses and dismisses past the threshold", async ({
    page,
  }, info) => {
    test.skip(!realTouch(info), "Drives a real finger with Chromium touch input");
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    const sheet = page.locator(".u-map__sheet");
    const top = () => sheet.evaluate((element) => Math.round(element.getBoundingClientRect().top) + 0);
    // It opens at its peek position; wait until the rise and its snap have stopped (a scroll sent while the
    // sheet is still rising is overwritten by it), expand it, then drag.
    await atRest(page);
    await page.locator(".u-sheet__dialog").evaluate((element) => {
      element.scrollTo({ top: element.querySelector(".u-map__sheet").offsetTop, behavior: "instant" });
    });
    await expect.poll(top).toBe(0);
    let touch = await finger(page);
    await touch.down(200, 300);
    await touch.moveTo(200, 360, 6);
    const near = await top();
    await touch.moveTo(200, 520, 8);
    const far = await top();
    expect(near).toBeGreaterThan(20);
    expect(far).toBeGreaterThan(near + 80); // it keeps tracking the finger down
    await touch.moveTo(200, 400, 8);
    const back = await top();
    expect(back).toBeLessThan(far - 80); // and back up again within the same touch
    await touch.moveTo(200, 330, 4);
    await page.waitForTimeout(250); // a resting finger carries no momentum
    await touch.up();
    await expect.poll(top).toBe(0); // short of the threshold it springs back open
    await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
    // A drag from the expanded sheet that stops at the peek keeps it open there.
    touch = await finger(page);
    await touch.down(200, 200);
    await touch.moveTo(200, 560, 12);
    await page.waitForTimeout(250);
    await touch.up();
    await expect(sheet).toHaveAttribute("data-u-state", "peek");
    await expect.poll(top).toBeGreaterThan(phone.height * 0.3);
    // A drag from the peek down past the threshold dismisses it. It starts on the sheet: the page above a
    // peeking sheet stays usable, so a touch there is the page's.
    touch = await finger(page);
    await expect.poll(top).toBeCloseTo(page.viewportSize().height * 0.55, -1); // settled at the peek (55dvh)
    const grab = (await top()) + 20; // on the handle bar, inside the screen whatever its height
    await touch.down(200, grab);
    await touch.moveTo(200, page.viewportSize().height - 4, 12);
    await page.waitForTimeout(250);
    await touch.up();
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await expect(page.locator('[data-u-select="courtyard"]')).not.toHaveAttribute("aria-current", "true");
  });

  test("the photo viewer follows the finger, springs back and dismisses past the threshold", async ({
    page,
  }, info) => {
    test.skip(!realTouch(info), "Drives a real finger with Chromium touch input");
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    const viewer = page.locator("#gallery-modal");
    await expect(viewer).toBeVisible();
    const content = viewer.locator(".u-viewer__content");
    const top = () => content.evaluate((element) => Math.round(element.getBoundingClientRect().top) + 0);
    await expect.poll(top).toBe(0);
    let touch = await finger(page);
    await touch.down(200, 300);
    await touch.moveTo(200, 520, 10);
    const far = await top();
    expect(far).toBeGreaterThan(100);
    await touch.moveTo(200, 380, 8);
    expect(await top()).toBeLessThan(far - 80);
    await touch.moveTo(200, 340, 4);
    await page.waitForTimeout(250);
    await touch.up();
    await expect.poll(top).toBe(0);
    await expect(viewer).toBeVisible();
    touch = await finger(page);
    await touch.down(200, 200);
    await touch.moveTo(200, 600, 12);
    await page.waitForTimeout(250);
    await touch.up();
    await expect(viewer).toBeHidden();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible(); // only the viewer closed
  });

  test("sheets sit on scroll snap with a grab handle, and settling dismissed closes them", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    const details = page.locator(".u-sheet__dialog");
    await expect(details).toHaveCSS("scroll-snap-type", "y mandatory");
    await expect(details).toHaveCSS("overscroll-behavior-y", "contain");
    const handle = await page.locator(".u-map__sheet .u-sheet__handle").evaluate((element) => ({
      width: getComputedStyle(element, "::before").width,
      height: getComputedStyle(element, "::before").height,
    }));
    expect(handle).toEqual({ width: "40px", height: "5px" });
    // The browser's snap lands a sheet released near its open position back on it.
    await expect.poll(() => details.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
    await details.evaluate(scrollToDismissed);
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    const viewer = page.locator("#gallery-modal");
    await expect(viewer).toHaveCSS("scroll-snap-type", "y mandatory");
    const viewerHandle = await viewer.locator(".u-viewer__content").evaluate((element) => ({
      width: getComputedStyle(element, "::before").width,
      height: getComputedStyle(element, "::before").height,
    }));
    expect(viewerHandle).toEqual({ width: "40px", height: "5px" });
    // The viewer arms its dismissal once it has placed itself at the photo; dismiss only after that.
    await expect.poll(() => viewer.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
    await viewer.evaluate(scrollToDismissed);
    await expect(viewer).toBeHidden();
  });

  // The sheet has risen and its scroll has settled at the peek: neither the rise nor a snap is still moving.
  // Measuring before that reads the sheet mid-flight, which is what made the handle test flaky on WebKit.
  const atRest = async (page) => {
    await expect(page.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "peek");
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const shell = document.querySelector(".u-sheet__dialog[open]");
          let last = -1;
          let still = 0;
          const frame = () => {
            still = shell.scrollTop === last ? still + 1 : 0;
            last = shell.scrollTop;
            if (still >= 3) resolve();
            else requestAnimationFrame(frame);
          };
          frame();
        }),
    );
  };

  test("the map sheet's grab handle is a button across the bar, centered, for every listing", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    const ids = await page
      .locator("[data-u-select]")
      .evaluateAll((all) => [...new Set(all.map((el) => el.getAttribute("data-u-select")))]);
    expect(ids.length).toBeGreaterThan(1);
    for (const id of ids) {
      await page.locator(`[data-u-select="${id}"]`).first().click();
      await atRest(page);
      const m = await page.locator(".u-map__sheet").evaluate((sheet) => {
        const top = sheet.getBoundingClientRect().top;
        const handle = sheet.querySelector(".u-sheet__handle").getBoundingClientRect();
        const pill = getComputedStyle(sheet.querySelector(".u-sheet__handle"), "::before");
        const close = sheet.querySelector(".u-map__dismiss").getBoundingClientRect();
        const header = sheet.querySelector(".u-overlay__header").getBoundingClientRect();
        // The bar ends where the content starts: the first visible block after the close button.
        const next = [...sheet.children].find(
          (c) =>
            !c.matches(".u-sheet__handle, .u-overlay__header, .u-sr") &&
            c.getBoundingClientRect().height > 0 &&
            getComputedStyle(c).display !== "none",
        );
        return {
          bar: handle.height,
          width: handle.width,
          sheet: sheet.clientWidth,
          pill: [pill.width, pill.height],
          closeTop: close.top - top,
          closeBottom: close.bottom - top,
          headerTop: header.top - top,
          headerBottom: header.bottom - top,
          contentTop: next.getBoundingClientRect().top - top,
        };
      });
      expect(m.bar, id).toBeGreaterThanOrEqual(44);
      expect(Math.abs(m.width - m.sheet), `${id} spans the sheet`).toBeLessThan(2);
      expect(m.pill).toEqual(["40px", "5px"]);
      // The close control sits in the family header under the handle bar, and the header precedes the content.
      expect(m.closeTop, id).toBeGreaterThanOrEqual(m.headerTop - 1);
      expect(m.closeBottom, id).toBeLessThanOrEqual(m.headerBottom + 1);
      expect(m.headerTop, id).toBeGreaterThanOrEqual(m.bar - 16);
      expect(m.contentTop, id).toBeGreaterThanOrEqual(m.headerBottom - 1);
      await page.locator(".u-sheet__dialog").evaluate(scrollToDismissed);
      await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    }
  });

  test("one grab handle: the map's sheet and a plain u-sheet draw the same handle", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    // A plain sheet, mounted next to the map by the same script.
    await page.evaluate(() => {
      const scope = document.createElement("div");
      const sheet = document.createElement("section");
      sheet.className = "u-sheet";
      sheet.id = "drift";
      sheet.setAttribute("aria-labelledby", "drift-title");
      const title = document.createElement("h2");
      title.id = "drift-title";
      title.textContent = "Drift";
      sheet.append(title);
      scope.append(sheet);
      document.body.append(scope);
      globalThis.UniformInteractions.mount(scope);
    });
    await page.locator('[data-u-select="courtyard"]').click();
    await atRest(page);
    await page.evaluate(() => globalThis.UniformInteractions.sheet(document.getElementById("drift"), true));
    await expect(page.locator("#drift")).toHaveAttribute("data-u-state", "peek");
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    const read = (selector) =>
      page.locator(selector).evaluate((sheet) => {
        const handle = sheet.querySelector(".u-sheet__handle");
        const box = handle.getBoundingClientRect();
        const style = getComputedStyle(handle);
        const pill = getComputedStyle(handle, "::before");
        return {
          tag: handle.tagName,
          type: handle.type,
          label: handle.getAttribute("aria-label"),
          expanded: handle.getAttribute("aria-expanded"),
          height: box.height,
          // The full width of the sheet, whatever its border.
          spans: Math.abs(box.width - sheet.clientWidth) < 2,
          cursor: style.cursor,
          background: style.backgroundColor,
          pill: [pill.width, pill.height, pill.borderTopLeftRadius, pill.backgroundColor],
          before: getComputedStyle(sheet, "::before").content,
        };
      });
    const mapped = await read(".u-map__sheet");
    const plain = await read("#drift");
    expect(mapped).toEqual(plain);
    expect(mapped.tag).toBe("BUTTON");
    expect(mapped.type).toBe("button");
    expect(mapped.spans).toBe(true);
    expect(mapped.height).toBeGreaterThanOrEqual(44);
    expect(mapped.label).toBeTruthy();
    // Neither sheet draws the old handle as a pseudo-element of the sheet itself.
    expect(mapped.before).toMatch(/^(none|normal)$/);
  });

  test("tapping the grab handle toggles peek and expanded", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    const sheet = page.locator(".u-map__sheet");
    const handle = sheet.getByRole("button", { name: "Expand sheet" });
    await expect(sheet).toHaveAttribute("data-u-state", "peek");
    await expect(handle).toHaveAttribute("aria-expanded", "false");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-u-state", "expanded");
    await expect(handle).toHaveAttribute("aria-expanded", "true");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-u-state", "peek");
    await expect(handle).toHaveAttribute("aria-expanded", "false");
  });

  test("the grab handle and close controls are visible on phones", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    const dismiss = page.locator(".u-map__dismiss");
    await expect(dismiss).toBeVisible();
    await expect(dismiss).toHaveCSS("clip-path", "none");
    const box = await rect(dismiss);
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
    expect(box.right).toBeLessThanOrEqual(phone.width);
    expect(box.top).toBeGreaterThanOrEqual(0);
    await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    const close = page.locator("#gallery-modal .u-viewer__close");
    await expect(close).toBeVisible();
    await expect(close).toHaveCSS("clip-path", "none");
    const closeBox = await rect(close);
    expect(Math.round(closeBox.width)).toBeGreaterThanOrEqual(44);
    expect(closeBox.right).toBeLessThanOrEqual(phone.width);
    // Both stay on screen while the content scrolls.
    await page.locator("#gallery-modal").evaluate((element) => element.scrollBy(0, 400));
    await expect(close).toBeInViewport();
    await close.click();
    await expect(page.locator("#gallery-modal")).toBeHidden();
    await expect(dismiss).toBeInViewport();
    await dismiss.click();
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
  });
});

test.describe("long-press context menus", () => {
  test("a held touch opens the menu while still down and the release neither selects nor closes it", async ({
    page,
  }) => {
    await page.goto(map);
    await showPhoneList(page);
    const card = page.locator('[data-u-select="courtyard"]');
    await card.scrollIntoViewIfNeeded(); // a phone's toolbar can push the first card below the fold
    const menu = page.getByRole("menu", { name: "Property actions" });
    // A touch pointer stream, so the check is the same in every engine.
    const send = (type, init = {}) =>
      card.evaluate(
        (element, [name, extra]) => {
          const box = element.getBoundingClientRect();
          element.dispatchEvent(
            new PointerEvent(name, {
              bubbles: true,
              cancelable: true,
              pointerId: 7,
              pointerType: "touch",
              isPrimary: true,
              clientX: box.x + 40,
              clientY: box.y + 40,
              ...extra,
            }),
          );
        },
        [type, init],
      );
    await send("pointerdown");
    await page.waitForTimeout(150);
    await expect(menu).toBeHidden(); // not yet: it could still be a tap
    await expect(menu).toBeVisible({ timeout: 2000 }); // held: open without a release
    await send("pointerup");
    await expect(menu).toBeVisible();
    await expect(card).not.toHaveAttribute("aria-current", "true");
    // A moving finger is a scroll, not a long press.
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await send("pointerdown");
    await send("pointermove", { clientX: 5, clientY: 5 });
    await page.waitForTimeout(800);
    await expect(menu).toBeHidden();
    await send("pointerup");
  });

  test("a real finger held on a card opens the menu before lifting", async ({ page }, info) => {
    test.skip(!realTouch(info), "Drives a real finger with Chromium touch input");
    await page.goto(map);
    await showPhoneList(page);
    const card = page.locator('[data-u-select="courtyard"]');
    const menu = page.getByRole("menu", { name: "Property actions" });
    await card.scrollIntoViewIfNeeded();
    const box = await rect(card);
    const touch = await finger(page);
    await touch.down(box.x + box.width / 2, box.y + box.height / 2);
    await expect(menu).toBeVisible({ timeout: 3000 });
    await touch.up();
    await expect(menu).toBeVisible();
    await expect(card).not.toHaveAttribute("aria-current", "true"); // lifting did not tap the card
    // Tapping a menu item still works afterwards.
    await menu.getByRole("menuitem", { name: "View details" }).tap();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
  });

  test("right-click opens while the button is down; the keyboard and the visible opener still work", async ({
    page,
    browserName,
  }) => {
    await page.goto(map);
    await showPhoneList(page);
    const card = page.locator('[data-u-select="courtyard"]');
    await card.scrollIntoViewIfNeeded(); // a phone's toolbar can push the first card below the fold
    const menu = page.getByRole("menu", { name: "Property actions" });
    // Chromium raises contextmenu on press on macOS and Linux; the other engines in this harness do not
    // report press timing the same way, so they are checked with the click form.
    if (browserName === "chromium") {
      const box = await rect(card);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down({ button: "right" });
      await expect(menu).toBeVisible();
      await page.mouse.up({ button: "right" });
      await expect(menu).toBeVisible();
    } else {
      await card.click({ button: "right" });
      await expect(menu).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await card.focus();
    await page.keyboard.press("Shift+F10");
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press(tabKey(browserName));
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
  });
});

test.describe("pressed states", () => {
  const snapshot = (element) => {
    const style = getComputedStyle(element);
    return JSON.stringify([
      style.transform,
      style.scale,
      style.backgroundColor,
      style.color,
      style.borderColor,
      style.boxShadow,
      style.opacity,
    ]);
  };
  async function pressedDiffers(page, target, host = target) {
    await target.scrollIntoViewIfNeeded();
    const rest = await host.evaluate(snapshot);
    const box = await rect(target);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(await target.evaluate((element) => element.matches(":active"))).toBe(true);
    const pressed = await host.evaluate(snapshot);
    await page.mouse.move(2, 2); // release elsewhere so nothing is activated
    await page.mouse.up();
    expect(pressed).not.toBe(rest);
  }

  test("buttons, icon buttons, view chips, cards, nav items and menu items respond to a press", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    await page.locator("#property-kind").selectOption("House");
    await pressedDiffers(page, page.getByRole("button", { name: "Clear", exact: true }));
    await pressedDiffers(page, page.locator('[data-u-record="courtyard"] .u-context-trigger'));
    const select = page.locator('[data-u-select="courtyard"]');
    await pressedDiffers(page, select, page.locator('[data-u-record="courtyard"]'));
    await pressedDiffers(page, page.locator(".s-resource").first());
    await select.click({ button: "right" });
    await pressedDiffers(page, page.getByRole("menuitem", { name: "Share property" }));
  });

  test("markers respond to a press without moving", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const marker = page.getByRole("button", { name: "Select The Limestone Two-Flat Greystone, $890,000" });
    test.skip(
      !(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))),
      "This browser build has no WebGL2, which the map renderer needs",
    );
    await marker.scrollIntoViewIfNeeded();
    const before = await rect(marker);
    const rest = await marker.evaluate(snapshot);
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(await marker.evaluate((element) => element.matches(":active"))).toBe(true);
    expect(await marker.evaluate(snapshot)).not.toBe(rest);
    const during = await rect(marker); // the renderer owns its transform: a press never moves it
    expect(during.x).toBeCloseTo(before.x, 0);
    expect(during.y).toBeCloseTo(before.y, 0);
    expect(during.width).toBeCloseTo(before.width, 0);
    await page.mouse.up();
  });

  test("pressed rules are never behind a hover query, so touch screens get them too", async ({ page }) => {
    await page.goto(map);
    const rules = await page.evaluate(pressedRules);
    expect(rules.behindHover).toEqual([]);
    // Buttons, icon buttons, chips, cards, nav items, menu items, markers; the viewer, carousel and map controls are icon buttons.
    for (const part of [".u-button", ".u-icon-button", ".u-map-card", ".u-nav", "menuitem", ".u-map-marker"])
      expect(
        rules.selectors.some((selector) => selector.includes(part)),
        part,
      ).toBe(true);
  });

  test("hover styles apply only where hover exists, so a tap leaves nothing stuck", async ({ page }) => {
    for (const path of ["/playground/examples/map-list.html", "/playground/", "/", "/components/"])
      await test.step(path, async () => {
        await page.goto(SITE + path);
        expect(await page.evaluate(stickyHoverRules)).toEqual([]);
      });
  });
});

test.describe("focus", () => {
  test("no global touch flag exists and keyboard focus is visible after a tap", async ({
    page,
    browserName,
  }, info) => {
    await page.goto(map);
    await page.locator("#property-kind").selectOption("House");
    const filter = page.getByRole("button", { name: "Clear", exact: true });
    if (info.project.use.hasTouch) await filter.tap();
    else await filter.click();
    await expect(page.locator("html")).not.toHaveAttribute("data-u-touch", /.*/);
    await page.keyboard.press(tabKey(browserName));
    await expect(page.locator(":focus")).toHaveCSS("outline-style", "solid");
    await expect(page.locator(":focus")).not.toHaveCSS("outline-width", "0px");
    expect(
      await page.evaluate(() =>
        [...document.styleSheets].some((sheet) => {
          try {
            return [...sheet.cssRules].some((rule) => rule.cssText.includes("data-u-touch"));
          } catch {
            return false;
          }
        }),
      ),
    ).toBe(false);
  });

  test("focus stays visible at phone width, in the details sheet and at 400% zoom", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 320, height: 256 }); // a 1280 x 1024 window at 400% zoom
    await page.goto(map);
    await showPhoneList(page);
    const card = page.locator('[data-u-select="courtyard"]');
    await card.focus();
    await page.keyboard.press("Enter");
    const details = page.locator("#map-sheet-title");
    await expect(details).toBeFocused();
    await expect(details).not.toHaveCSS("outline-style", "none");
    await page.keyboard.press(tabKey(browserName));
    await expect(page.locator(":focus")).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Escape");
    await expect(card).toBeFocused();
    await expect(card).toHaveCSS("outline-style", "solid");
  });
});

test.describe("scroll lock", () => {
  const locked = (page) =>
    page.locator("html").evaluate((html) => getComputedStyle(html).overflowY === "hidden");

  test("menus and tooltips never lock the page; a modal dialog does and unlocks on close", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable");
    const column = await page.locator("main").evaluate((element) => element.getBoundingClientRect().x);
    // A menu.
    await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
    await expect(page.getByRole("menu", { name: "Property actions" })).toBeVisible();
    expect(await locked(page)).toBe(false);
    await page.keyboard.press("Escape");
    // A tooltip-style popover.
    await page.evaluate(() => {
      const tip = document.createElement("div");
      tip.id = "tip";
      tip.setAttribute("popover", "auto");
      tip.setAttribute("role", "tooltip");
      tip.textContent = "Tip";
      document.body.append(tip);
      tip.showPopover();
    });
    await expect(page.locator("#tip")).toBeVisible();
    expect(await locked(page)).toBe(false);
    await page.evaluate(() => document.querySelector("#tip").hidePopover());
    // A modal dialog locks, without moving the layout.
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    await expect(page.locator("#gallery-modal")).toBeVisible();
    expect(await locked(page)).toBe(true);
    await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable");
    expect(await page.locator("main").evaluate((element) => element.getBoundingClientRect().x)).toBe(column);
    await page.keyboard.press("Escape");
    await expect(page.locator("#gallery-modal")).toBeHidden();
    expect(await locked(page)).toBe(false);
  });

  test("on phones only the expanded details sheet and the viewer lock; the menu does not", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
    await expect(page.getByRole("menu", { name: "Property actions" })).toBeVisible();
    expect(await locked(page)).toBe(false);
    await page.keyboard.press("Escape");
    await page.locator('[data-u-select="courtyard"]').click();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
    // At peek the page behind stays usable and scrolls; expanded, it is locked.
    await expect(page.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "peek");
    expect(await locked(page)).toBe(false);
    await page.locator(".u-map__sheet .u-sheet__handle").click();
    await expect(page.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "expanded");
    expect(await locked(page)).toBe(true);
    await page.locator(".u-map__dismiss").click();
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    expect(await locked(page)).toBe(false);
  });

  test("a modal dialog outside the kit's own does not lock unless it opts in", async ({ page }) => {
    await page.goto(map);
    const results = await page.evaluate(() => {
      const make = (optIn) => {
        const dialog = document.createElement("dialog");
        if (optIn) dialog.setAttribute("data-u-scroll-lock", "");
        document.body.append(dialog);
        dialog.showModal();
        const state = getComputedStyle(document.documentElement).overflowY === "hidden";
        dialog.close();
        dialog.remove();
        return state;
      };
      return { plain: make(false), optedIn: make(true) };
    });
    expect(results).toEqual({ plain: false, optedIn: true });
  });
});

test.describe("context menu placement", () => {
  test("UniformInteractions.place puts the menu beside the pointer and flips it at a corner", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await page.goto(map);
    const menu = page.getByRole("menu", { name: "Property actions" });
    const open = (x, y) =>
      page.evaluate(
        ([x, y]) =>
          document
            .querySelector('[data-u-record="courtyard"] [data-u-select]')
            .dispatchEvent(
              new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y }),
            ),
        [x, y],
      );
    // Room below and to the right: the menu's corner is at the pointer.
    await open(200, 200);
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("data-u-state", "placed");
    let box = await menu.boundingBox();
    expect(Math.round(box.x)).toBe(200);
    expect(Math.round(box.y)).toBe(200);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    // No room below or right: it opens above and to the left, ending at the pointer, inside the viewport.
    await open(1274, 694);
    await expect(menu).toBeVisible();
    box = await menu.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(1274 + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(694 + 0.5);
    expect(box.x).toBeGreaterThanOrEqual(8);
    expect(box.y).toBeGreaterThanOrEqual(8);
    await page.keyboard.press("Escape");
    // From the visible opener the menu sits below it and never covers it.
    await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
    await expect(menu).toBeVisible();
    box = await menu.boundingBox();
    const trigger = await rect(page.locator('[data-u-record="courtyard"] .u-context-trigger'));
    expect(box.y >= trigger.bottom - 0.5 || box.y + box.height <= trigger.top + 0.5).toBe(true);
  });
});

test.describe("progress bar", () => {
  test("the fill moves with transform only and its layout never changes", async ({ page }) => {
    await page.goto(map);
    const result = await page.evaluate(() => {
      const scope = document.createElement("div");
      const bar = document.createElement("div");
      bar.className = "u-progress";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", "Sample");
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("aria-valuenow", "25");
      bar.append(document.createElement("span"));
      scope.append(bar);
      document.body.append(scope);
      const dispose = globalThis.UniformInteractions.mount(scope);
      const fill = bar.firstElementChild;
      const read = () => {
        const style = getComputedStyle(fill);
        return {
          width: fill.getBoundingClientRect().width,
          transform: style.transform,
          property: style.transitionProperty,
          share: bar.style.getPropertyValue("--u-progress"),
        };
      };
      const first = read();
      bar.setAttribute("aria-valuenow", "75");
      return new Promise((resolve) =>
        setTimeout(() => {
          const second = read();
          dispose();
          scope.remove();
          resolve({ first, second });
        }, 0),
      );
    });
    expect(result.first.property).toBe("transform");
    expect(result.first.share).toBe("0.25");
    expect(result.second.share).toBe("0.75");
    expect(result.second.width).toBe(result.first.width); // never a width change
    const offset = (transform) =>
      Number(transform.match(/matrix\([^,]+, [^,]+, [^,]+, [^,]+, ([^,]+),/)?.[1]);
    expect(offset(result.first.transform)).toBeCloseTo(-0.75 * result.first.width, 0);
    expect(offset(result.second.transform)).toBeLessThan(0);
  });
});

test.describe("feedback is announced once and shown in the one window toast spot", () => {
  test("sharing from a card's menu answers in a window toast and still announces in the status line", async ({
    page,
    context,
    browserName,
  }) => {
    await allowClipboard(context, browserName);
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const card = page.locator('[data-u-record="condo"]');
    await card.scrollIntoViewIfNeeded();
    await card.locator(".u-context-trigger").click();
    await page.getByRole("menuitem", { name: "Share property" }).click();
    // The answer is a toast anchored to the window, bottom-center, where every toast in the kit appears.
    const note = page.locator(".u-toast__message");
    await expect(note).toBeVisible();
    await expect(note).toHaveText("Property link copied.");
    const noteBox = await rect(page.locator(".u-toast"));
    expect(Math.abs((noteBox.left + noteBox.right) / 2 - 640)).toBeLessThan(2);
    expect(900 - noteBox.bottom).toBeLessThanOrEqual(40);
    await expect(page.locator("[data-u-map-selection]")).toHaveText("Property link copied."); // for screen readers
    // The note does not announce a second time.
    await expect(note).toHaveAttribute("aria-hidden", "true");
    // It clears on its own.
    await expect(note).toBeHidden({ timeout: 9000 });
  });

  test("saving from a card's menu answers on that card; the save button itself changes in place", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const card = page.locator('[data-u-record="courtyard"]');
    await card.locator(".u-context-trigger").click();
    await page.getByRole("menuitem", { name: "Save property" }).click();
    await expect(page.locator(".u-toast__message")).toHaveText("Saved to shortlist.");
    await expect(page.locator("[data-u-map-selection]")).toContainText(
      "Saved The Cedar & Glass Courtyard Residence to shortlist",
    );
    // Saving from the menu does not open the details.
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await expect(card).toHaveAttribute("data-u-selected", "false");
    // The shortlist kept it: the details show the saved state when they open later.
    await card.locator("[data-u-select]").click();
    await expect(page.getByRole("button", { name: "Saved to shortlist" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
