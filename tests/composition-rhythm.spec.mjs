import { test, expect } from "@playwright/test";
import { openKitPage } from "./support/kit-page.mjs";

// Composition rhythm: the children of a layout primitive carry no block margin, so the primitive's gap is the
// only space between them; a panel has no space above its first child or below its last and one step between
// the others; and a page header in a stack is spaced by the stack alone.

const BODY = `
<div class="u-stack" id="stack">
  <div class="u-page-header" id="header"><div><h1 class="u-page-title">Title</h1><p class="u-lede">Lede.</p></div></div>
  <section class="u-panel" id="panel">
    <div class="u-cluster" id="cluster"><h2 class="u-heading">Pre-approval letter</h2><span class="u-tag u-tag--warn">Missing</span></div>
    <p>A letter from your lender.</p>
    <div class="u-field"><label for="f">Choose the PDF</label><input id="f" type="file" /><span class="u-file-row" id="row" data-u-state="needed">No file selected.</span></div>
    <progress class="u-meter" id="meter" value="0" max="3">0</progress>
    <p class="u-callout u-callout--warning" id="callout">Still missing: a letter.</p>
  </section>
  <section class="u-panel" id="field-last"><h2 class="u-heading">Last field</h2><div class="u-field" id="last"><label for="g">Name</label><input id="g" /></div></section>
  <div class="u-form-footer" id="footer"><span class="u-hint">Add all three.</span><button class="u-button" type="button">Send</button></div>
</div>
<div class="u-grid" id="grid"><h2 class="u-heading">A</h2><p>B</p></div>
<div class="u-sidebar" id="sidebar"><h2 class="u-heading">A</h2><p>B</p></div>
<div class="u-actions" id="actions"><p>A</p><p>B</p></div>
<div class="u-switcher" id="switcher"><h2 class="u-heading">A</h2><p>B</p></div>`;

const box = (page, selector) =>
  page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return {
      top: r.top,
      bottom: r.bottom,
      pad: { top: parseFloat(s.paddingTop), bottom: parseFloat(s.paddingBottom) },
      border: { top: parseFloat(s.borderTopWidth), bottom: parseFloat(s.borderBottomWidth) },
    };
  });

for (const width of [390, 1280]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openKitPage(page, { body: BODY, stylesheets: ["design.css"], scripts: [] });
    });

    test("children of every primitive have no block margin", async ({ page }) => {
      const offenders = await page.evaluate(() => {
        const out = [];
        for (const id of ["stack", "cluster", "panel", "grid", "sidebar", "actions", "switcher"])
          for (const child of document.getElementById(id).children) {
            const s = getComputedStyle(child);
            if (s.marginTop !== "0px" && !(id === "panel" && child !== child.parentElement.firstElementChild))
              out.push(`${id} > ${child.className || child.tagName} margin-top ${s.marginTop}`);
            if (s.marginBottom !== "0px")
              out.push(`${id} > ${child.className || child.tagName} margin-bottom ${s.marginBottom}`);
          }
        return out;
      });
      expect(offenders).toEqual([]);
    });

    test("a heading and a tag in a cluster share a vertical center, and the cluster is as tall as its tallest item", async ({
      page,
    }) => {
      const [h, t, c] = await Promise.all(
        ["#cluster .u-heading", "#cluster .u-tag", "#cluster"].map((s) =>
          page.locator(s).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return { mid: (r.top + r.bottom) / 2, height: r.height };
          }),
        ),
      );
      expect(Math.abs(h.mid - t.mid)).toBeLessThanOrEqual(1);
      expect(c.height).toBeLessThanOrEqual(Math.max(h.height, t.height) + 1);
    });

    test("a page header in a stack is spaced from the next block by the stack gap alone", async ({
      page,
    }) => {
      const gap = await page.evaluate(() => {
        const h = document.getElementById("header").getBoundingClientRect();
        const p = document.getElementById("panel").getBoundingClientRect();
        return {
          between: p.top - h.bottom,
          stack: parseFloat(getComputedStyle(document.getElementById("stack")).rowGap),
        };
      });
      expect(gap.between).toBeCloseTo(gap.stack, 0);
    });

    test("a panel has no extra space above its first child or below its last, and one step between", async ({
      page,
    }) => {
      for (const id of ["panel", "field-last"]) {
        const p = await box(page, `#${id}`);
        const kids = await page.locator(`#${id} > *`).evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom };
          }),
        );
        expect(kids[0].top - p.top).toBeCloseTo(p.border.top + p.pad.top, 0);
        expect(p.bottom - kids.at(-1).bottom).toBeCloseTo(p.border.bottom + p.pad.bottom, 0);
        const step = 16; // --u-space-4
        for (let i = 1; i < kids.length; i++) expect(kids[i].top - kids[i - 1].bottom).toBeCloseTo(step, 0);
      }
    });

    test("a file status row sits one step under its input, and the form footer centers its items", async ({
      page,
    }) => {
      const gap = await page.evaluate(() => {
        const input = document.getElementById("f").getBoundingClientRect();
        const row = document.getElementById("row").getBoundingClientRect();
        return row.top - input.bottom;
      });
      expect(gap).toBeGreaterThanOrEqual(6);
      const [hint, button] = await Promise.all(
        ["#footer .u-hint", "#footer .u-button"].map((s) =>
          page.locator(s).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return (r.top + r.bottom) / 2;
          }),
        ),
      );
      if (width > 600) expect(Math.abs(hint - button)).toBeLessThanOrEqual(1);
    });
  });
}
