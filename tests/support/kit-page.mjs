import { readFileSync } from "node:fs";
import { behaviorScripts } from "./bundles.mjs";

// Builds a small page from the shipped pattern fragments and kit scripts, for specs that need components
// from different patterns side by side. The page is written into a same-origin document so scripts load
// from /dist exactly as an adopter's page loads them.
export const pattern = (name) =>
  readFileSync(new URL(`../../dist/patterns/${name}.html`, import.meta.url), "utf8");

export const SCRIPTS = ["strings.js", "format.js", "interactions.js", "context-menu.js", "map-list.js"];

export async function openKitPage(
  page,
  {
    body,
    query = "",
    htmlAttributes = 'lang="en"',
    head = "",
    stylesheets = ["design.css", "map.css"],
    scripts = SCRIPTS,
  } = {},
) {
  await page.goto(`/dist/vars.css${query}`); // any same-origin file: the page content is set below
  await page.setContent(
    `<!doctype html><html ${htmlAttributes}><head><meta charset="utf-8" />${head}` +
      stylesheets.map((name) => `<link rel="stylesheet" href="/dist/${name}" />`).join("") +
      behaviorScripts(scripts)
        .map((name) => (name.startsWith("<") ? name : `<script src="/dist/${name}"></script>`))
        .join("") +
      `</head><body class="u-root"><main>${body}</main></body></html>`,
    { waitUntil: "load" },
  );
}

// The console as a list of { type, text }, recorded from the start.
export function recordConsole(page) {
  const messages = [];
  page.on("console", (message) => messages.push({ type: message.type(), text: message.text() }));
  return messages;
}
