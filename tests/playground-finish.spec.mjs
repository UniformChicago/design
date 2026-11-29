import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";

for (const width of [390, 1440])
  for (const theme of ["light", "dark"]) {
    test.describe(`finish ${width} ${theme}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width, height: 960 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
          route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
        );
      });
      test("map preserves context, separates marker targets and removes repeated area", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/map-list.html");
        await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
        const rects = await page
          .locator(".u-map-marker")
          .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
        for (let a = 0; a < rects.length; a++)
          for (let b = a + 1; b < rects.length; b++) {
            const x = Math.min(rects[a].right, rects[b].right) - Math.max(rects[a].left, rects[b].left);
            const y = Math.min(rects[a].bottom, rects[b].bottom) - Math.max(rects[a].top, rects[b].top);
            expect(x <= 0 || y <= 0).toBe(true);
          }
        if (width < 1024) await page.locator('[data-u-map-view="list"]').check({ force: true });
        await page.locator('[data-u-select="bungalow"]').click();
        await expect(page.locator("[data-u-selection-area]")).toBeHidden();
        await expect(page.locator("[data-u-selection-layout]")).toContainText("1,400 sq ft");
        if (width >= 1024) {
          await expect(page.locator(".u-map__surface")).toBeVisible();
          expect(await page.locator(".u-map-marker").count()).toBe(rects.length);
        } else {
          const location = await page.locator("[data-u-selection-location]").boundingBox();
          const footer = await page.locator("[data-u-selection-actions]").boundingBox();
          expect(location.y + location.height).toBeLessThanOrEqual(footer.y);
        }
        await page.locator("[data-u-selection-save]").click();
        await expect(page.locator("[data-u-map-saved]")).toHaveText("1");
        await page
          .getByRole("button", { name: width < 1024 ? "Close details" : "Show map", exact: true })
          .click();
        await page.locator("#map-search").fill("no-matching-home");
        await expect(page.locator("[data-u-map-empty]")).toBeVisible();
        await page.locator("[data-u-map-empty] [data-u-map-clear]").click();
        await expect(page.locator("[data-u-map-count]")).toHaveText("5 homes");
      });
      test("intake validates, advances and retains the review data", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/multi-step-intake.html");
        await page.locator("[data-u-next]").click();
        await expect(page.locator("#move-error")).toBeVisible();
        await page.locator("#move").check();
        await page.locator("[data-u-next]").click();
        await page.locator("#area").fill("Maple Grove Park");
        await page.locator("#budget").fill("650000");
        const when = page.locator("#when");
        if (await when.count()) await when.selectOption({ index: 1 });
        await page.locator("[data-u-next]").click();
        await page.locator("#name").fill("Example customer");
        await page.locator("#email").fill("customer@example.com");
        await page.locator("#consent").check();
        await page.locator("[data-u-next]").click();
        await expect(page.locator("#review-contact")).toContainText("customer@example.com");
        await expect(page.locator("#review-where")).toContainText("Maple Grove Park");
        await page.locator("[data-u-back]").click();
        await expect(page.locator("#name")).toHaveValue("Example customer");
      });
      test("dashboard edits and approves the local draft with clear feedback", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/status-dashboard.html");
        await page.locator('#hero-review [data-u-review="edit"]').click();
        await page.locator("#edit-body").fill("An edited example reply.");
        await page.locator("[data-u-save-draft]").click();
        await expect(page.locator("#email-body")).toHaveText("An edited example reply.");
        await page.locator('#hero-review [data-u-review="approve"]').click();
        await expect(page.locator("#all-clear")).toBeVisible();
        await expect(page.locator("[data-u-review-count]").first()).toHaveText("2");
      });
      test("collection filters, recovers and restores focus from details", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/searchable-collection.html");
        await page.locator("#document-search").fill("certificate");
        await expect(page.locator("#document-count")).toHaveText("1 record");
        await page.locator("#document-status").selectOption("requested");
        await expect(page.getByRole("heading", { name: "No matching documents" })).toBeVisible();
        await page.locator("#clear-filters").click();
        await expect(page.locator("#document-count")).toHaveText("3 records");
        const trigger = page.locator('[data-u-dialog-open="document-details-0"]');
        await trigger.click();
        await expect(page.locator("#document-details-0")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
      });
      test("component specimens retain dialog and local-file recovery", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/component-states.html");
        const trigger = page.getByRole("button", { name: "Remove sample" });
        await trigger.click();
        await expect(page.getByRole("button", { name: "Keep sample" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        await page
          .locator("#sample-file")
          .setInputFiles({ name: "example.txt", mimeType: "text/plain", buffer: Buffer.from("example") });
        await expect(page.locator("#sample-file")).toHaveAttribute("aria-invalid", "true");
        await page.locator("#sample-file").setInputFiles({
          name: "example.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-example"),
        });
        await expect(page.locator("#file-status")).toContainText("Selected locally, not uploaded");
      });
      test("calculator invalid values recover without losing the estimate", async ({ page }) => {
        await page.goto(SITE + "/playground/previews/calculator.html");
        const before = await page.locator("#calc-payment").textContent();
        await page.locator("#calc-rate").fill("invalid");
        await page.locator("#calc-rate").blur();
        await expect(page.locator("#calc-rate")).toHaveAttribute("aria-invalid", "true");
        await page.locator("#calc-rate").fill("7");
        await page.locator("#calc-rate").blur();
        await expect(page.locator("#calc-rate")).not.toHaveAttribute("aria-invalid", "true");
        await expect(page.locator("#calc-payment")).not.toHaveText(before);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      });
      test("part examples use portable markup, native controls and truthful state headings", async ({
        page,
      }) => {
        await page.goto(SITE + "/playground/#auth");
        const preview = page.frameLocator("#preview");
        await expect(preview.locator("#email")).toHaveAttribute("autocomplete", "username");
        await expect(preview.locator("#password")).toHaveAttribute("autocomplete", "current-password");
        expect(await page.locator("#editor").inputValue()).not.toMatch(/\sstyle=/);
        await page.goto(SITE + "/playground/#callout");
        const toggle = page.locator("#customize-toggle");
        if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false")
          await toggle.click();
        await page.locator("#variant").selectOption("Error");
        await expect(preview.getByRole("heading", { name: "Your changes weren’t saved" })).toBeVisible();
        await page.goto(SITE + "/playground/#empty");
        if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false")
          await toggle.click();
        await page.locator("#variant").selectOption("No results");
        await expect(preview.getByRole("heading", { name: "No matching documents" })).toBeVisible();
      });
      test("full workflow preview has no automated accessibility violations", async ({ page }) => {
        for (const path of [
          "multi-step-intake.html",
          "status-dashboard.html",
          "searchable-collection.html",
          "component-states.html",
          "calculator.html",
          "map-list.html",
        ]) {
          await page.goto(SITE + "/playground/previews/" + path);
          const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
          expect(result.violations.map((v) => `${path}: ${v.id}: ${v.nodes.length}`)).toEqual([]);
        }
      });
    });
  }
