import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const hostile = readFileSync(new URL("./fixtures/hostile-theme.css", import.meta.url), "utf8");

// design.embed.css inside a hostile host theme renders kit components exactly as design.css does on a page
// the kit owns.
const snippet = `
<section class="u-panel">
  <span class="u-eyebrow">Listing</span>
  <h2 class="u-section-heading">Courtyard house</h2>
  <p class="u-lede">Three bedrooms near the park.</p>
  <span class="u-tag u-tag--ok">Active</span>
  <dl class="u-facts"><dt>Price</dt><dd>$425,000</dd></dl>
  <div class="u-field"><label for="e-name">Name</label><input id="e-name" /></div>
  <div class="u-field"><label for="e-kind">Kind</label><span class="u-select"><select id="e-kind"><option>House</option></select></span></div>
  <div class="u-actions"><button type="button" class="u-button">Save</button><a class="u-button u-button--quiet" href="#">Share</a></div>
  <div class="u-table"><table><thead><tr><th>Room</th></tr></thead><tbody><tr><td>Kitchen</td></tr></tbody></table></div>
</section>`;
const PROPS = [
  "display",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-transform",
  "text-decoration-line",
  "color",
  "background-color",
  "box-shadow",
  "box-sizing",
  "list-style-type",
  "text-align",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-top-width",
  "border-top-style",
  "border-left-width",
  "border-top-left-radius",
];
const styles = (page) =>
  page.evaluate(
    (props) =>
      [...document.querySelectorAll(".u-root section, .u-root section *")].map((el) => {
        const cs = getComputedStyle(el);
        return [
          el.tagName.toLowerCase() + "." + (el.getAttribute("class") || ""),
          Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)])),
        ];
      }),
    PROPS,
  );

test("the embed build keeps kit components intact inside a hostile host theme", async ({ page }) => {
  await page.route("**/hostile-theme.css", (route) =>
    route.fulfill({ contentType: "text/css", body: hostile }),
  );
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await page.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root">${snippet}</body></html>`,
    { waitUntil: "load" },
  );
  const owned = await styles(page);
  await page.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/hostile-theme.css" /><link rel="stylesheet" href="/dist/design.embed.css" /></head>` +
      `<body><article class="entry-content"><h2>Host heading</h2><div class="u-root">${snippet}</div></article></body></html>`,
    { waitUntil: "load" },
  );
  const embedded = await styles(page);
  // The host theme really is in force on the page.
  expect(await page.locator(".entry-content > h2").evaluate((h) => getComputedStyle(h).textTransform)).toBe(
    "uppercase",
  );
  expect(embedded.map(([name]) => name)).toEqual(owned.map(([name]) => name));
  for (const [index, [name, values]] of owned.entries()) expect(embedded[index][1], name).toEqual(values);
  // The host keeps its own styles outside .u-root.
  expect(await page.locator(".entry-content > h2").evaluate((h) => getComputedStyle(h).textTransform)).toBe(
    "uppercase",
  );
});
