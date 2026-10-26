import { test, expect } from "@playwright/test";
import {
  SITE,
  allowClipboard,
  finger,
  pressedRules,
  scrollToDismissed,
  stickyHoverRules,
  tabKey,
} from "./support/browser.mjs";

// Native feel: finger-tracking sheets, long-press menus, pressed states, focus, scroll lock and feedback.
// Real touch drags run only in Chromium (CDP touch events become native scrolling there). WebKit and Firefox
// keep portable checks; what only a device can verify is listed in the build report.
const map = SITE + "/workflows/map.html";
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
    await page.locator('[data-u-select="courtyard"]').click();
    const sheet = page.locator(".u-map__sheet");
    const top = () => sheet.evaluate((element) => Math.round(element.getBoundingClientRect().top) + 0);
    // It opens at its peek position; expand it, then drag.
    await expect(page.locator(".u-map__selection")).toHaveAttribute("data-u-state", "peek");
    await page.locator(".u-map__selection").evaluate((element) => {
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
    await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-pressed", "true");
    // A drag from the expanded sheet that stops at the peek keeps it open there.
    touch = await finger(page);
    await touch.down(200, 200);
    await touch.moveTo(200, 560, 12);
    await page.waitForTimeout(250);
    await touch.up();
    await expect(page.locator(".u-map__selection")).toHaveAttribute("data-u-state", "peek");
    await expect.poll(top).toBeGreaterThan(phone.height * 0.3);
    // A drag from the peek down past the threshold dismisses it.
    touch = await finger(page);
    await touch.down(200, 400);
    await touch.moveTo(200, 800, 12);
    await page.waitForTimeout(250);
    await touch.up();
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-pressed", "false");
  });

  test("the photo viewer follows the finger, springs back and dismisses past the threshold", async ({
    page,
  }, info) => {
    test.skip(!realTouch(info), "Drives a real finger with Chromium touch input");
    await page.goto(map);
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator("[data-u-selection-photo]").click();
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
    await page.locator('[data-u-select="courtyard"]').click();
    const details = page.locator(".u-map__selection");
    await expect(details).toHaveCSS("scroll-snap-type", "y mandatory");
    await expect(details).toHaveCSS("overscroll-behavior-y", "contain");
    const handle = await page.locator(".u-map__sheet").evaluate((element) => ({
      width: getComputedStyle(element, "::before").width,
      height: getComputedStyle(element, "::before").height,
    }));
    expect(handle).toEqual({ width: "40px", height: "5px" });
    // The browser's snap lands a sheet released near its open position back on it.
    await expect.poll(() => details.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
    await details.evaluate(scrollToDismissed);
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator("[data-u-selection-photo]").click();
    const viewer = page.locator("#gallery-modal");
    await expect(viewer).toHaveCSS("scroll-snap-type", "y mandatory");
    const viewerHandle = await viewer.locator(".u-viewer__content").evaluate((element) => ({
      width: getComputedStyle(element, "::before").width,
      height: getComputedStyle(element, "::before").height,
    }));
    expect(viewerHandle).toEqual({ width: "40px", height: "5px" });
    await viewer.evaluate(scrollToDismissed);
    await expect(viewer).toBeHidden();
  });

  test("the map sheet's grab handle sits inside the sheet with equal space above and below, for every listing", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    const ids = await page
      .locator("[data-u-select]")
      .evaluateAll((all) => [...new Set(all.map((el) => el.getAttribute("data-u-select")))]);
    expect(ids.length).toBeGreaterThan(1);
    for (const id of ids) {
      await page.locator(`[data-u-select="${id}"]`).first().click();
      const details = page.locator(".u-map__selection");
      await expect.poll(() => details.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
      const m = await page.locator(".u-map__sheet").evaluate((sheet) => {
        const handle = getComputedStyle(sheet, "::before");
        const top = sheet.getBoundingClientRect().top;
        const above = parseFloat(handle.marginTop);
        // The content starts right after the dismiss control; the handle is centered between that and the edge.
        const control = sheet.querySelector(".u-map__dismiss");
        const next = [...sheet.children]
          .slice([...sheet.children].indexOf(control) + 1)
          .find((c) => getComputedStyle(c).position !== "absolute" && c.getBoundingClientRect().height > 0);
        const below = next.getBoundingClientRect().top - top - above - parseFloat(handle.height);
        const dismiss = control.getBoundingClientRect();
        return {
          above,
          below,
          dismissBottom: dismiss.bottom - top,
          bar: above + parseFloat(handle.height) + below,
        };
      });
      expect(Math.abs(m.above - m.below), `${id}: ${JSON.stringify(m)}`).toBeLessThan(1);
      expect(m.above).toBeGreaterThanOrEqual(8);
      expect(m.dismissBottom).toBeLessThanOrEqual(m.bar + 0.5);
      await details.evaluate(scrollToDismissed);
      await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    }
  });

  test("the grab handle and close controls are visible on phones", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await page.locator('[data-u-select="courtyard"]').click();
    const dismiss = page.locator(".u-map__dismiss");
    await expect(dismiss).toBeVisible();
    await expect(dismiss).toHaveCSS("clip-path", "none");
    const box = await rect(dismiss);
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
    expect(box.right).toBeLessThanOrEqual(phone.width);
    expect(box.top).toBeGreaterThanOrEqual(0);
    await page.locator("[data-u-selection-photo]").click();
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
    const card = page.locator('[data-u-select="courtyard"]');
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
    await expect(card).toHaveAttribute("aria-pressed", "false");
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
    const card = page.locator('[data-u-select="courtyard"]');
    const menu = page.getByRole("menu", { name: "Property actions" });
    await card.scrollIntoViewIfNeeded();
    const box = await rect(card);
    const touch = await finger(page);
    await touch.down(box.x + box.width / 2, box.y + box.height / 2);
    await expect(menu).toBeVisible({ timeout: 3000 });
    await touch.up();
    await expect(menu).toBeVisible();
    await expect(card).toHaveAttribute("aria-pressed", "false"); // lifting did not tap the card
    // Tapping a menu item still works afterwards.
    await menu.getByRole("menuitem", { name: "View details" }).tap();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
  });

  test("right-click opens while the button is down; the keyboard and the visible opener still work", async ({
    page,
    browserName,
  }) => {
    await page.goto(map);
    const card = page.locator('[data-u-select="courtyard"]');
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
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    await pressedDiffers(page, page.getByRole("button", { name: "Clear filter", exact: true }));
    await pressedDiffers(page, page.getByRole("button", { name: "List only", exact: true }));
    await pressedDiffers(page, page.locator('[data-u-record="courtyard"] .u-context-trigger'));
    const select = page.locator('[data-u-select="courtyard"]');
    await pressedDiffers(page, select, page.locator('[data-u-record="courtyard"]'));
    await pressedDiffers(page, page.locator(".u-app__desktop-nav a:not([aria-current])").first());
    await select.click({ button: "right" });
    await pressedDiffers(page, page.getByRole("menuitem", { name: "Share property" }));
  });

  test("markers respond to a press without moving", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const marker = page.getByRole("button", { name: "Select Garden house, $560,000" });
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
    // Buttons, icon buttons, chips, cards, nav items, menu items, markers and the viewer controls.
    for (const part of [
      ".u-button",
      ".u-icon-button",
      ".u-map-card",
      ".u-nav",
      "menuitem",
      ".u-map-marker",
      ".u-viewer__close",
    ])
      expect(
        rules.selectors.some((selector) => selector.includes(part)),
        part,
      ).toBe(true);
  });

  test("hover styles apply only where hover exists, so a tap leaves nothing stuck", async ({ page }) => {
    for (const path of ["/workflows/map.html", "/gallery/index.html", "/"])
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
    const filter = page.getByRole("button", { name: "Clear filter", exact: true });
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
    const card = page.locator('[data-u-select="courtyard"]');
    await card.focus();
    await page.keyboard.press("Enter");
    const details = page.locator("#map-selection");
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
    await page.locator("[data-u-selection-photo]").click();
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
    await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
    await expect(page.getByRole("menu", { name: "Property actions" })).toBeVisible();
    expect(await locked(page)).toBe(false);
    await page.keyboard.press("Escape");
    await page.locator('[data-u-select="courtyard"]').click();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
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

test.describe("feedback appears where the user acted", () => {
  test("sharing from a card's menu answers on that card and still announces in the status line", async ({
    page,
    context,
    browserName,
  }) => {
    await allowClipboard(context, browserName);
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const card = page.locator('[data-u-record="terrace"]');
    await card.scrollIntoViewIfNeeded();
    await card.locator(".u-context-trigger").click();
    await page.getByRole("menuitem", { name: "Share property" }).click();
    const note = card.locator(".u-map-card__note");
    await expect(note).toBeVisible();
    await expect(note).toHaveText("Property link copied.");
    const noteBox = await rect(note);
    const cardBox = await rect(card);
    expect(noteBox.top).toBeGreaterThanOrEqual(cardBox.top);
    expect(noteBox.bottom).toBeLessThanOrEqual(cardBox.bottom);
    expect(noteBox.left).toBeGreaterThanOrEqual(cardBox.left);
    expect(noteBox.right).toBeLessThanOrEqual(cardBox.right);
    await expect(page.locator("[data-u-map-selection]")).toHaveText("Property link copied."); // for screen readers
    // The note does not announce a second time.
    await expect(note).toHaveAttribute("aria-hidden", "true");
    // It clears on its own.
    await expect(note).toBeHidden({ timeout: 6000 });
  });

  test("saving from a card's menu answers on that card; the save button itself changes in place", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const card = page.locator('[data-u-record="courtyard"]');
    await card.locator(".u-context-trigger").click();
    await page.getByRole("menuitem", { name: "Save property" }).click();
    await expect(card.locator(".u-map-card__note")).toHaveText("Saved to shortlist.");
    await expect(page.locator("[data-u-map-selection]")).toContainText("Saved Courtyard house to shortlist");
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
