// The built docs site under test (set by playwright.config.mjs; see UNIFORM_TEST_PORT).
export const SITE = process.env.UNIFORM_SITE_URL || "http://127.0.0.1:4401";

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

// A vertical swipe as the kit's handlers see it: touchstart then touchend, read through touches and
// changedTouches. WebKit has no Touch constructor, so plain events carry the touch lists on every engine.
// Self-contained so it can be passed straight to locator.evaluate(). This stands in for the gesture; real
// finger tracking is verified on devices.
export function swipeElement(element, { x = 100, from = 50, to = 200 } = {}) {
  element.scrollTop = 0;
  const point = (y) => ({ identifier: 1, target: element, clientX: x, clientY: y });
  const fire = (type, touches, changedTouches) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      touches: { value: touches },
      changedTouches: { value: changedTouches },
    });
    element.dispatchEvent(event);
  };
  fire("touchstart", [point(from)], [point(from)]);
  fire("touchend", [], [point(to)]);
  return { animating: element.dataset.uState === "dismissing", open: element.open ?? null };
}
