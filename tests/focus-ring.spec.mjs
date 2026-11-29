import { test, expect } from "@playwright/test";
import { SITE, tabKey } from "./support/browser.mjs";

// The focus ring never draws on primary: a control filled with primary takes the ring outside its box, at
// --u-state-focus-offset, where it sits on the surface around the control (the solver holds focus at 3:1
// or better on the surfaces and the inverse surface, never on primary). Every component example on the
// docs page is checked in both modes.
for (const mode of ["light", "dark"])
  test(`focus never draws on primary in ${mode} mode`, async ({ page, browserName }) => {
    await page.goto(SITE + "/components/");
    await page.evaluate((mode) => (document.documentElement.dataset.uTheme = mode), mode);
    // Keyboard modality, so programmatic focus matches :focus-visible.
    await page.keyboard.press(tabKey(browserName));
    const report = await page.evaluate(() => {
      const probe = document.createElement("i");
      document.body.append(probe);
      const resolve = (value) => {
        probe.style.color = value;
        return getComputedStyle(probe).color;
      };
      const primary = resolve("var(--u-color-primary)");
      const focusable = [
        ...document.querySelectorAll("button, a[href], input, select, textarea, summary, [tabindex]"),
      ].filter(
        (el) => !el.closest("iframe, [hidden], [inert]") && !el.disabled && el.getClientRects().length,
      );
      const filled = [];
      const found = [];
      for (const el of focusable) {
        const style = getComputedStyle(el);
        if (style.backgroundColor !== resolve(getComputedStyle(el).getPropertyValue("--u-color-primary")))
          continue;
        el.focus();
        if (document.activeElement !== el) continue;
        const now = getComputedStyle(el);
        if (now.outlineStyle === "none" || parseFloat(now.outlineWidth) === 0) continue;
        filled.push(el.className);
        if (parseFloat(now.outlineOffset) < 0)
          found.push(
            `${el.tagName.toLowerCase()}.${el.className} draws its ring inside (${now.outlineOffset})`,
          );
        // The ring sits on the nearest painted background around the control, which is never primary.
        let parent = el.parentElement;
        while (parent && getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)")
          parent = parent.parentElement;
        if (parent && getComputedStyle(parent).backgroundColor === primary)
          found.push(`${el.tagName.toLowerCase()}.${el.className} sits on primary`);
      }
      probe.remove();
      return { filled: filled.length, found };
    });
    expect(report.filled, "primary-filled controls checked").toBeGreaterThan(0);
    expect(report.found).toEqual([]);
  });
