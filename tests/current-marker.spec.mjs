import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { openData } from "./support/data.mjs";

// The current-item marker: nav, tabs, navbar and pagination draw "you are here" from one token set
// (--u-current-size, --u-current-color), at the same thickness and flush with the item. Its color is never a
// status role, and ARIA, not a class, drives it.
const SOURCES = ["nav", "tabs", "navbar", "pagination"];

const body = `
  <ul class="u-nav"><li><a id="nav" href="#" aria-current="page">Overview</a></li></ul>
  <div class="u-tabs"><div class="u-tabs__list" role="tablist">
    <button id="tab" class="u-tabs__tab" role="tab" aria-selected="true">One</button>
    <button id="tab2" class="u-tabs__tab" role="tab" aria-selected="false">Two</button></div></div>
  <nav class="u-navbar"><ul class="u-navbar__list"><li><a id="navbar" href="#" aria-current="page">Home</a></li></ul></nav>
  <nav aria-label="Pages"><ul class="u-pagination"><li><a id="page" href="#" aria-current="page">3</a></li></ul></nav>
  <ol class="u-breadcrumbs"><li><a id="crumb" aria-current="page">Here</a></li></ol>
  <span id="s-success" class="u-tag u-tag--ok">a</span><span id="s-warning" class="u-tag u-tag--warn">b</span>
  <span id="s-danger" class="u-tag u-tag--danger">c</span><span id="s-info" class="u-tag u-tag--info">d</span>`;

test("the marker's token set is declared identically in every source", () => {
  const decls = SOURCES.map((n) => {
    const css = readFileSync(new URL(`../components/src/${n}.css`, import.meta.url), "utf8");
    const m = css.match(/--u-current-size:[^;]+;\s*--u-current-color:[^;]+;\s*--u-current-edge:[^;]+;/);
    expect(m, n).not.toBeNull();
    return m[0];
  });
  expect(new Set(decls).size).toBe(1);
});

for (const theme of ["light", "dark"]) {
  test(`one thickness, flush, brand color apart from status (${theme})`, async ({ page }) => {
    await openData(page, body, { theme });
    const r = await page.evaluate(() => {
      const css = (id, prop) => getComputedStyle(document.getElementById(id))[prop];
      const status = {};
      for (const k of ["success", "warning", "danger", "info"]) {
        const tag = getComputedStyle(document.getElementById(`s-${k}`));
        status[k] = tag.borderInlineStartColor;
      }
      return {
        navW: css("nav", "borderInlineStartWidth"),
        navC: css("nav", "borderInlineStartColor"),
        shadows: ["tab", "navbar", "page"].map((id) => css(id, "boxShadow")),
        crumb: css("crumb", "boxShadow"),
        crumbW: css("crumb", "fontWeight"),
        tabW: [css("tab", "fontWeight"), css("tab2", "fontWeight")],
        status,
      };
    });
    expect(r.navW).toBe("3px");
    // Horizontal markers: identical shadow = identical thickness, offset and color.
    expect(new Set(r.shadows).size).toBe(1);
    expect(r.shadows[0]).toMatch(/inset/);
    expect(r.shadows[0]).toMatch(/0px -3px 0px 0px/);
    // The vertical marker has the same color as the horizontal ones.
    expect(r.shadows[0]).toContain(r.navC);
    // Breadcrumb: text weight only.
    expect(r.crumb).toBe("none");
    expect(Number(r.crumbW)).toBeGreaterThanOrEqual(600);
    // Selected tabs keep constant width: selection never changes the weight.
    expect(r.tabW[0]).toBe(r.tabW[1]);
    // Never a status color.
    for (const [k, c] of Object.entries(r.status)) expect(c, k).not.toBe(r.navC);
  });
}

test("a class does not mark the current item", async ({ page }) => {
  await openData(
    page,
    `<ul class="u-nav"><li><a id="a" class="is-current active u-current" href="#">x</a></li></ul>`,
  );
  expect(await page.locator("#a").evaluate((e) => getComputedStyle(e).borderInlineStartColor)).toBe(
    "rgba(0, 0, 0, 0)",
  );
});
