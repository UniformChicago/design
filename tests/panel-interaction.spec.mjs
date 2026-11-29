import { test, expect } from "@playwright/test";
import { SITE, showPhoneList, tabKey } from "./support/browser.mjs";

// Interaction review fixes: the modal phone sheet, menu dismissal, stepper failure, the busy button and
// right-to-left mirroring. Each test fails on the code it replaced.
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

test.describe("the phone results sheet", () => {
  test("keeps the page behind it inert: Tab never leaves the sheet", async ({ page, browserName }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
    // At peek the page beside the sheet stays usable; expanded, everything beside the sheet's ancestors is
    // inert, so the toolbar and the list cannot be reached.
    await expect(page.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "peek");
    expect(await page.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
    await page.locator(".u-map__sheet .u-sheet__handle").click();
    await expect(page.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "expanded");
    expect(
      await page.evaluate(() => ({
        toolbar: Boolean(document.querySelector(".u-map__bar").closest("[inert]")),
        results: Boolean(document.querySelector(".u-map__results").closest("[inert]")),
        sheet: Boolean(document.querySelector(".u-map__sheet").closest("[inert]")),
      })),
    ).toEqual({ toolbar: true, results: true, sheet: false });
    const outside = [];
    const seen = new Set();
    for (let press = 0; press < 40; press++) {
      await page.keyboard.press(tabKey(browserName));
      const [where, id] = await page.evaluate(() => {
        const active = document.activeElement;
        const inside =
          active === document.body || document.querySelector(".u-map__selection").contains(active);
        return [
          inside ? null : `${active.tagName}.${active.className}`,
          `${active.tagName}#${active.id}.${active.className}:${active.textContent.slice(0, 20)}`,
        ];
      });
      outside.push(where);
      // One lap of the sheet's own tab stops is the whole check; past it the browser wraps to its own chrome.
      if (seen.has(id)) break;
      seen.add(id);
    }
    expect(outside.filter(Boolean)).toEqual([]);
    // Closing the sheet gives the page back.
    await page.locator("#map-sheet-title").focus();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    expect(await page.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
  });

  test("opens at a peek, expands on drag, and the page above a peeking sheet stays usable", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').click();
    const sheet = page.locator(".u-map__sheet");
    const dialog = page.locator(".u-sheet__dialog");
    const top = () => sheet.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    await expect(sheet).toHaveAttribute("data-u-state", "peek");
    // The peek shows the top of the sheet only: the sheet starts well below the top and above the bottom.
    await expect.poll(top).toBeGreaterThan(phone.height * 0.3);
    expect(await top()).toBeLessThan(phone.height * 0.7);
    await dialog.evaluate((e) =>
      e.scrollTo({ top: e.querySelector(".u-map__sheet").offsetTop, behavior: "instant" }),
    );
    await expect.poll(top).toBe(0);
    await expect(sheet).toHaveAttribute("data-u-state", "expanded");
    // Back at the peek, a press on the page above the sheet is the page's own: the sheet stays open.
    await dialog.evaluate((e) =>
      e.scrollTo({ top: e.querySelector(".u-map__sheet").offsetTop * 0.35, behavior: "instant" }),
    );
    await expect(sheet).toHaveAttribute("data-u-state", "peek");
    await page.mouse.click(phone.width / 2, 60);
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
    // Dragged down to the end it dismisses, and the card is no longer selected.
    await dialog.evaluate((e) => e.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await expect(page.locator('[data-u-select="courtyard"]')).not.toHaveAttribute("aria-current", "true");
  });

  test("clears the safe areas on the home indicator, the notch and the side cut-outs", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    const insets = await page.evaluate(() => {
      const found = {};
      const visit = (rules) => {
        for (const rule of rules) {
          if (rule.cssRules) visit(rule.cssRules);
          const text = rule.cssText || "";
          if (!rule.selectorText || !text.includes("safe-area-inset")) continue;
          for (const side of ["top", "bottom", "left", "right"])
            if (text.includes(`safe-area-inset-${side}`))
              (found[side] ||= []).push(rule.selectorText.split(",")[0]);
        }
      };
      for (const sheet of document.styleSheets) {
        try {
          visit(sheet.cssRules);
        } catch {
          /* cross-origin sheets cannot be read */
        }
      }
      return found;
    });
    const sheetRule = (side) =>
      (insets[side] || []).filter((selector) => /u-(map__(sheet|dismiss)|sheet__close)/.test(selector));
    for (const side of ["top", "bottom", "left", "right"]) expect(sheetRule(side), side).not.toEqual([]);
  });

  test("saving from a card's menu leaves the sheet closed and the page usable", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto(map);
    await showPhoneList(page);
    await page.locator('[data-u-select="courtyard"]').focus();
    await page.keyboard.press("Shift+F10");
    await expect(page.getByRole("menuitem", { name: "View details" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(".u-toast__message")).toHaveText("Saved to shortlist.");
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
    await expect(page.locator(".u-map__sheet")).not.toHaveAttribute("data-u-state", /.*/);
    expect(await page.evaluate(() => document.querySelectorAll("[inert]").length)).toBe(0);
  });
});

test.describe("context menu dismissal", () => {
  test("the focus scroll after a long press lifts does not close the menu; a later scroll does", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 420 });
    await page.goto(map);
    const trigger = page.locator('[data-u-select="courtyard"]');
    const menu = page.locator("#property-context");
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(
      200,
    );
    const press = (type) =>
      trigger.evaluate((element, name) => {
        const box = element.getBoundingClientRect();
        element.dispatchEvent(
          new PointerEvent(name, {
            pointerType: "touch",
            isPrimary: true,
            bubbles: true,
            clientX: box.x + 20,
            clientY: box.y + 20,
          }),
        );
      }, type);
    await press("pointerdown");
    await expect(menu).toBeVisible(); // the hold fires while the finger is down
    await press("pointerup");
    const before = await trigger.evaluate((e) => e.getBoundingClientRect().top);
    await page.evaluate(() => scrollBy(0, 80)); // the page moves as the finger lifts
    expect(Math.abs((await trigger.evaluate((e) => e.getBoundingClientRect().top)) - before)).toBeGreaterThan(
      20,
    );
    await page.waitForTimeout(150);
    await expect(menu).toBeVisible();
    // Once the moment has passed, a scroll that moves the trigger is the user moving away.
    await page.waitForTimeout(700);
    await page.evaluate(() => scrollBy(0, 80));
    await expect(menu).toBeHidden();
  });

  test("a press outside that dismisses the menu does not click what is underneath", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    const filter = page.locator("#property-kind");
    await filter.selectOption("House");
    const menu = page.locator("#property-context");
    await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
    await expect(menu).toBeVisible();
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(filter).toHaveValue("House"); // the dismissing tap was only a dismissal
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(filter).toHaveValue("all"); // the next one works
  });
});

test.describe("stepper completion", () => {
  test("a rejected wait shows the error, leaves the busy state and dispatches uniform:submit-error", async ({
    page,
  }) => {
    await page.goto(SITE + "/playground/examples/multi-step-intake.html");
    await page.locator(".u-intake__choice:has(input[value=Buy])").click();
    const next = page.locator("#next");
    await next.click();
    await page.locator("#area").fill("Canal District");
    await page.locator("#budget").fill("500000");
    await next.click();
    await page.locator("#name").fill("Wren Halloway");
    await page.locator("#email").fill("wren@example.com");
    await page.locator("#consent").check();
    await next.click();
    await page.evaluate(() => {
      window.__errors = [];
      document.addEventListener("uniform:submit-error", (event) =>
        window.__errors.push(String(event.detail.error)),
      );
      document.addEventListener(
        "uniform:submit",
        (event) => {
          event.stopPropagation();
          event.detail.waitUntil(Promise.reject(new Error("offline")));
        },
        true,
      );
    });
    await next.click();
    await expect(page.locator("#form-status")).toHaveText(/Something went wrong/);
    await expect(next).not.toHaveAttribute("aria-busy", /./);
    await expect(next).not.toHaveAttribute("aria-disabled", /./);
    expect(await page.evaluate(() => window.__errors)).toEqual(["Error: offline"]);
    // The next attempt starts clean.
    await next.click();
    await expect.poll(() => page.evaluate(() => window.__errors.length)).toBe(2);
  });
});

test.describe("busy button", () => {
  test("looks different from disabled, including in forced colors", async ({ page, browserName }) => {
    await page.goto(SITE + "/playground/examples/component-states.html");
    const busy = page.getByRole("button", { name: "Saving…" });
    const ring = () =>
      busy.evaluate((element) => {
        const style = getComputedStyle(element, "::before");
        const own = getComputedStyle(element);
        return {
          content: style.content,
          border: style.borderTopStyle,
          width: style.borderTopWidth,
          color: style.borderTopColor,
          background: own.backgroundColor,
        };
      });
    const normal = await ring();
    expect(normal.content).toBe('""');
    expect(normal.border).toBe("dotted");
    expect(parseFloat(normal.width)).toBeGreaterThan(0);
    expect(normal.color).not.toBe(normal.background);
    // A button that is only disabled has no ring.
    const plain = await page.evaluate(() => {
      const button = document.createElement("button");
      button.className = "u-button";
      button.setAttribute("aria-disabled", "true");
      document.body.append(button);
      return getComputedStyle(button, "::before").content;
    });
    expect(["none", "normal"]).toContain(plain);
    if (browserName === "webkit") return; // WebKit does not emulate forced colors
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await ring();
    expect(forced.border).toBe("dotted");
    expect(forced.color).not.toBe(forced.background);
  });
});

test.describe("right-to-left", () => {
  const rtl = (page) => page.evaluate(() => (document.documentElement.dir = "rtl"));

  test("the selected card, the viewer chevrons and the arrow glyph mirror", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    await page.locator('[data-u-select="courtyard"]').click();
    const card = page.locator('[data-u-record="courtyard"]');
    await expect(card).toHaveAttribute("data-u-state", "selected");
    await expect(card.locator(".u-card__selected")).toHaveCount(0);
    await rtl(page);
    // Fresh elements with the kit classes, so the check does not depend on a closed dialog or a hidden state
    // having a box (a phone project hides the chevrons altogether).
    await page.evaluate(() => {
      const holder = document.createElement("div");
      holder.id = "mirror-fixture";
      holder.innerHTML =
        '<button class="u-viewer__nav u-viewer__nav--next"><svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg></button><span class="u-map__arrow">\u2192</span>';
      holder.querySelector("button").style.display = "flex";
      document.body.append(holder);
    });
    const transform = (selector) =>
      page.locator(`#mirror-fixture ${selector}`).evaluate((element) => getComputedStyle(element).transform);
    expect(await transform("svg")).toBe("matrix(-1, 0, 0, 1, 0, 0)");
    expect(await transform(".u-map__arrow")).toBe("matrix(-1, 0, 0, 1, 0, 0)");
    await page.evaluate(() => (document.documentElement.dir = "ltr"));
    expect(await transform("svg")).toBe("none");
    expect(await transform(".u-map__arrow")).toBe("none");
  });

  test("the photo viewer's arrow keys follow the reading direction", async ({ page }, info) => {
    test.skip(Boolean(info.project.use.hasTouch), "Desktop pointer controls");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(map);
    await page.locator('[data-u-select="courtyard"]').click();
    await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    const caption = page.locator("#gallery-caption");
    await expect(page.locator("#gallery-modal")).toBeVisible();
    await expect(caption).toContainText("Exterior");
    await page.keyboard.press("ArrowLeft"); // backwards in left-to-right text, and there is nothing before
    await expect(caption).toContainText("Exterior");
    await page.keyboard.press("ArrowRight");
    await expect(caption).toContainText("Living room");
    await rtl(page);
    await page.keyboard.press("ArrowRight"); // backwards now
    await expect(caption).toContainText("Exterior");
    await page.keyboard.press("ArrowLeft"); // forwards
    await expect(caption).toContainText("Living room");
  });
});
