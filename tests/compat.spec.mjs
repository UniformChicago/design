import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tokens } from "../dist/tokens.js";

// Pre-1.0 markup (the gallery and pattern fragments as published before 1.0, kept in
// tests/fixtures/pre-1.0) renders with design.css and compat.css: the old data-theme attribute sets the
// mode wherever it sits, whatever the device prefers, and every u-* class in the markup is styled.
const DIR = fileURLToPath(new URL("fixtures/pre-1.0/", import.meta.url));
const renames = JSON.parse(
  readFileSync(fileURLToPath(new URL("../build/renames-1.0.json", import.meta.url))),
);
const REMOVED = new Set(renames.removedClasses);
const ROLES = ["surface", "on-surface", "on-surface-muted", "primary", "link", "border-strong"];
const OLD = { "--u-bg": "surface", "--u-fg": "on-surface", "--u-link": "link" };
const expected = (mode) =>
  Object.fromEntries(ROLES.map((r) => [r, tokens.themes.neutral[mode].standard.color[r]]));

// The body of a full document, or a fragment as it is; scripts are left out (the markup is under test).
const markup = (file) => {
  const html = readFileSync(DIR + file, "utf8");
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return body.replace(/<script[\s\S]*?<\/script>/gi, "");
};
const page = (body, mode) =>
  `<!doctype html><html lang="en" data-theme="${mode}"><head>` +
  ["design", "widgets", "map", "compat"]
    .map((f) => `<link rel="stylesheet" href="/dist/${f}.css" />`)
    .join("") +
  `</head><body class="u-root">${body}<div id="region" data-theme="${mode === "light" ? "dark" : "light"}">` +
  `<p id="region-text">Region</p><div class="u-root" id="region-root">Nested</div></div></body></html>`;

const roles = (p, selector) =>
  p.evaluate(
    ([selector, names, old]) => {
      const style = getComputedStyle(document.querySelector(selector));
      const read = (n) => style.getPropertyValue(n).trim().toLowerCase();
      return {
        roles: Object.fromEntries(names.map((n) => [n, read(`--u-color-${n}`)])),
        old: Object.fromEntries(Object.keys(old).map((n) => [n, read(n)])),
        background: style.backgroundColor,
      };
    },
    [selector, ROLES, OLD],
  );
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

// Every u-* class the markup uses, minus the ones no stylesheet matches.
const unstyled = (p) =>
  p.evaluate(
    (removed) => {
      const selectors = [];
      const walk = (rules) => {
        for (const rule of rules) {
          if (rule.selectorText) selectors.push(rule.selectorText);
          if (rule.cssRules) walk(rule.cssRules);
        }
      };
      for (const sheet of document.styleSheets) walk(sheet.cssRules);
      const styled = new Set(selectors.flatMap((s) => [...s.matchAll(/\.(u-[\w-]+)/g)].map((m) => m[1])));
      const used = new Set([...document.querySelectorAll("[class]")].flatMap((el) => [...el.classList]));
      return [...used].filter((c) => c.startsWith("u-") && !styled.has(c) && !removed.includes(c)).sort();
    },
    [...REMOVED],
  );

const FILES = readdirSync(DIR).filter((f) => f.endsWith(".html"));

for (const device of ["light", "dark"]) {
  const mode = device === "light" ? "dark" : "light";
  test(`data-theme="${mode}" wins over a ${device} device, on the root and on a region`, async ({
    page: p,
  }) => {
    await p.emulateMedia({ colorScheme: device });
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
    await p.setContent(page(markup("component-states.html"), mode), { waitUntil: "load" });
    const body = await roles(p, "body");
    expect(body.roles).toEqual(expected(mode));
    expect(body.background).toBe(rgb(expected(mode).surface));
    for (const [old, now] of Object.entries(OLD)) expect(body.old[old], old).toBe(expected(mode)[now]);
    for (const id of ["#region", "#region-text", "#region-root"])
      expect((await roles(p, id)).roles, id).toEqual(expected(device));
  });
}

for (const file of FILES)
  test(`pre-1.0 ${file} has no unstyled u-* class with compat.css`, async ({ page: p }) => {
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
    await p.setContent(page(markup(file), "light"), { waitUntil: "load" });
    expect(await unstyled(p)).toEqual([]);
  });

// The old custom-property names are read-only aliases: reading one gives the current value of its role,
// but setting one changes nothing the kit reads. Adopters set the new name.
test("setting an old custom-property name does not change the new one", async ({ page: p }) => {
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await p.setContent(page('<div id="set">Set</div>', "light"), { waitUntil: "load" });
  const result = await p.evaluate(() => {
    const el = document.querySelector("#set");
    const read = (name) => getComputedStyle(el).getPropertyValue(name).trim();
    const before = { old: read("--u-bg"), now: read("--u-color-surface") };
    el.style.setProperty("--u-bg", "rgb(255, 0, 0)");
    el.style.backgroundColor = "var(--u-color-surface)";
    return {
      before,
      after: { old: read("--u-bg"), now: read("--u-color-surface") },
      painted: getComputedStyle(el).backgroundColor,
    };
  });
  expect(result.before.old).toBe(result.before.now);
  expect(result.after.old).toBe("rgb(255, 0, 0)");
  expect(result.after.now).toBe(result.before.now);
  expect(result.painted).not.toBe("rgb(255, 0, 0)");
});
