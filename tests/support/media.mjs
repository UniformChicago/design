import { exampleMarkup } from "../../build/example-assets.mjs";
import { readFileSync } from "node:fs";
import { behaviorScripts } from "./bundles.mjs";

// Helpers for the media family specs (gallery, carousel, viewer, hotspots, tour): a page built around the
// catalog examples, with the stylesheets and scripts an adopter links. The examples point at /design/gallery/img/
// (dist/ served at /design/); the test server serves the same files at /gallery/img/.
export const example = (name) =>
  exampleMarkup(new URL("../../", import.meta.url).pathname, `catalog/examples/${name}.html`).replaceAll(
    "/design/gallery/img/",
    "/gallery/img/",
  );

export const MEDIA = ["gallery", "carousel", "hotspots", "tour"];
// Every media example on one page; the gallery example carries the viewer dialog the carousel opens too.
export const all = () =>
  MEDIA.map((name) => `<section aria-label="${name}">${example(name)}</section>`).join("");

export async function openMedia(
  page,
  body,
  { theme = "dark", dir = "", contrast = "", mount = true, head = "", wait = "load", options = {} } = {},
) {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  const attrs = [
    'lang="en"',
    `data-u-theme="${theme}"`,
    dir && `dir="${dir}"`,
    contrast && `data-u-contrast="${contrast}"`,
  ]
    .filter(Boolean)
    .join(" ");
  await page.setContent(
    `<!doctype html><html ${attrs}><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/widgets.css" />${head}` +
      behaviorScripts(["strings.js", "interactions.js"])
        .map((name) => `<script src="/dist/${name}"></script>`)
        .join("") +
      `</head><body class="u-root"><main>${body}</main></body></html>`,
    { waitUntil: wait },
  );
  if (mount)
    await page.evaluate((options) => {
      window.__dispose = UniformInteractions.mount(document, options);
    }, options);
}

// Waits until every image in the page has loaded or failed.
export const imagesSettled = (page) =>
  page.waitForFunction(() => [...document.images].every((img) => img.complete || img.loading === "lazy"));

export const fitsWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
