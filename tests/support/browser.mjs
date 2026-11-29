// The built docs site under test (set by playwright.config.mjs; see UNIFORM_TEST_PORT).
export const SITE = process.env.UNIFORM_SITE_URL || "http://127.0.0.1:4601";

// Cross-engine test helpers: every spec runs on Chromium, WebKit (desktop and iPhone) and Firefox.

// Clipboard permissions exist only in Chromium automation. Elsewhere a page-local clipboard stands in, so
// the copy flows themselves are still exercised on every engine.
export async function allowClipboard(context, browserName) {
  if (browserName === "chromium") return context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.addInitScript(() => {
    let text = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          text = String(value);
        },
        readText: async () => text,
      },
    });
  });
}

// Safari moves focus to links only with Option+Tab (its default "Press Tab to highlight" setting is off).
export const tabKey = (browserName) => (browserName === "webkit" ? "Alt+Tab" : "Tab");

// A real finger in Chromium: CDP touch events that the browser turns into native scrolling, so scroll
// physics (drag, reversal, snap, momentum) run exactly as they do for a user. Only Chromium projects can
// drive it; WebKit and Firefox have no equivalent, so those engines keep portable checks and the feel itself
// is verified on a device.
export async function finger(page) {
  const session = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const frame = () => page.waitForTimeout(16);
  let at = null;
  return {
    async down(x, y) {
      at = { x, y };
      await send("touchStart", [at]);
      await frame();
    },
    // Move to (x, y) in equal steps over successive display frames.
    async moveTo(x, y, steps = 8) {
      const from = at;
      for (let step = 1; step <= steps; step++) {
        at = { x: from.x + ((x - from.x) * step) / steps, y: from.y + ((y - from.y) * step) / steps };
        await send("touchMove", [at]);
        await frame();
      }
    },
    async up() {
      await send("touchEnd", []);
      await session.detach();
    },
  };
}

// The scroll position a sheet reaches when a finger drags it past the threshold and the browser snaps it
// to its dismissed position. Self-contained so it can be passed to locator.evaluate(). The drag itself is
// driven by a real finger in the Chromium tests; this is the portable stand-in for the other engines.
export function scrollToDismissed(element) {
  element.scrollTo({ top: 0, behavior: "instant" });
}

// Whether a `:hover` rule anywhere in the page's stylesheets applies outside a hover media query. Self-
// contained so it can be passed to page.evaluate(). Returns the offending selectors.
export function stickyHoverRules() {
  const found = [];
  const visit = (rules, hoverOnly) => {
    for (const rule of rules) {
      if (rule.cssRules && !rule.selectorText) {
        const guarded = hoverOnly || (rule.media && /hover:\s*hover/.test(rule.media.mediaText));
        visit(rule.cssRules, guarded);
      } else if (rule.selectorText && !hoverOnly && /:hover/.test(rule.selectorText)) {
        found.push(rule.selectorText);
      }
      if (rule.cssRules && rule.selectorText) visit(rule.cssRules, hoverOnly);
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      visit(sheet.cssRules, false);
    } catch {
      /* cross-origin sheets cannot be read */
    }
  }
  return found;
}

// Every `:active` rule in the page's stylesheets, and which of them sit behind a hover query (none may:
// a touch screen reports no hover). Self-contained so it can be passed to page.evaluate().
export function pressedRules() {
  const selectors = [];
  const behindHover = [];
  const visit = (rules, hoverOnly) => {
    for (const rule of rules) {
      if (rule.selectorText) {
        if (/:active/.test(rule.selectorText)) {
          selectors.push(rule.selectorText);
          if (hoverOnly) behindHover.push(rule.selectorText);
        }
      }
      if (rule.cssRules)
        visit(rule.cssRules, hoverOnly || Boolean(rule.media && /hover/.test(rule.media.mediaText)));
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      visit(sheet.cssRules, false);
    } catch {
      /* cross-origin sheets cannot be read */
    }
  }
  return { selectors, behindHover };
}

// A sheet places itself again on the frame after it opens (WebKit scrolls an opening dialog to what it focused),
// and a dismissal sent in that frame is overwritten. A finger is never that fast, so a test waits until the
// scroll has held still for a few frames before it settles the sheet on its dismissed position.
export async function dismissWhenSettled(locator) {
  await locator.evaluate(
    (element) =>
      new Promise((resolve) => {
        let last = -1;
        let still = 0;
        const frame = () => {
          still = element.scrollTop === last ? still + 1 : 0;
          last = element.scrollTop;
          if (still >= 4) resolve();
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
  );
  await locator.evaluate(scrollToDismissed);
}

// A phone shows the map or the list, never both: once the map is live the map view hides the cards. Tests that
// work from a card switch to the List view first, after the map has settled so a late map state cannot undo it.
// Where the Map | List switch does not exist (a laptop and wider) the cards are already there.
export async function showPhoneList(page) {
  const views = page.locator(".u-map__views");
  await views.waitFor({ state: "attached" });
  if (!(await views.isVisible())) return;
  await page
    .locator(".u-map__surface[data-u-state]:not([data-u-state='loading'])")
    .waitFor({ state: "attached" });
  await views.locator("label", { hasText: /^List$/ }).click();
  await page.locator('.u-map__layout[data-u-view="list"]').waitFor({ state: "attached" });
}
