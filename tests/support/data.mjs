import { readFileSync } from "node:fs";
import { behaviorScripts } from "./bundles.mjs";

// Helpers for the data family specs (table, facts, stats, charts, matrix, card): a page built around a
// catalog example or a fragment of markup, with the stylesheets and scripts an adopter links.
export const example = (name) =>
  readFileSync(new URL(`../../catalog/examples/${name}.html`, import.meta.url), "utf8");

export const SCRIPTS = ["strings.js", "format.js", "interactions.js", "charts.js"];

export async function openData(
  page,
  body,
  { theme = "dark", lang = "en", dir = "", scripts = [], contrast = "", head = "", wait = "load" } = {},
) {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  const attrs = [
    `lang="${lang}"`,
    `data-u-theme="${theme}"`,
    dir && `dir="${dir}"`,
    contrast && `data-u-contrast="${contrast}"`,
  ]
    .filter(Boolean)
    .join(" ");
  await page.setContent(
    `<!doctype html><html ${attrs}><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />` +
      `<link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/widgets.css" />${head}` +
      behaviorScripts(scripts)
        .map((name) => `<script src="/dist/${name}"></script>`)
        .join("") +
      `</head><body class="u-root"><main>${body}</main></body></html>`,
    { waitUntil: wait },
  );
}

// True when the page does not scroll sideways.
export const fitsWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
