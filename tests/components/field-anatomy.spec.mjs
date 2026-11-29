import { test, expect } from "@playwright/test";
import { openKitPage } from "../support/kit-page.mjs";

for (const density of ["comfortable", "compact"])
  for (const dir of ["ltr", "rtl"])
    test(`field anatomy works without page CSS: ${density}, ${dir}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 1000 });
      await openKitPage(page, {
        stylesheets: ["design.css"],
        head: '<meta name="viewport" content="width=device-width,initial-scale=1">',
        scripts: [],
        body: `<main class="u-stack" dir="${dir}" data-u-density="${density}">
          <div class="u-field">
            <div class="u-field__header">
              <label for="price">Requested earnest money deposit in US dollars</label>
              <span class="u-hint">Optional</span>
            </div>
            <div class="u-field__control">
              <span class="u-field__affix" aria-hidden="true">USD</span>
              <input id="price" inputmode="numeric" aria-invalid="true" aria-describedby="hint error" />
            </div>
            <span class="u-hint" id="hint">Enter the amount agreed with the seller.</span>
            <span class="u-field__error" id="error">Enter a whole dollar amount.</span>
          </div>
          <div class="u-field"><label for="fixed">Confirmed amount</label>
            <div class="u-field__control"><input id="fixed" readonly value="25000" />
              <span class="u-field__affix" aria-hidden="true">USD</span></div>
          </div>
          <div class="u-field"><label for="off">Unavailable amount</label>
            <div class="u-field__control"><span class="u-field__affix" aria-hidden="true">USD</span>
              <input id="off" disabled /></div>
          </div>
          <fieldset class="u-choice-group u-choice-group--plain"><legend>Contact preference</legend>
            <label class="u-choice"><input type="radio" name="contact" checked /> Email the designated representative</label>
            <label class="u-choice"><input type="radio" name="contact" /> Phone</label>
          </fieldset>
        </main>`,
      });
      await expect(page.getByLabel("Requested earnest money deposit in US dollars")).toBeVisible();
      await expect(page.locator("#hint")).toBeVisible();
      await expect(page.locator("#error")).toBeVisible();
      await expect(page.locator("#off")).toBeDisabled();
      await expect(page.locator("#fixed")).toHaveAttribute("readonly", "");
      const input = await page.locator("#price").boundingBox();
      const affix = await page.locator(".u-field__affix").first().boundingBox();
      expect(Math.abs(input.y + input.height / 2 - affix.y - affix.height / 2)).toBeLessThan(1);
      expect(dir === "rtl" ? affix.x > input.x : affix.x < input.x).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await page.locator("#price").focus();
      await expect(page.locator("#price")).toBeFocused();
      await expect(page.locator("input[name=contact]").first()).toBeChecked();
      const coarse = await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
      if (coarse) expect(input.height).toBeGreaterThanOrEqual(44);
    });
