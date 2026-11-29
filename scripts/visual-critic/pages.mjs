// The page list for the screenshot critic. Pure functions, no browser: capture.mjs and the unit
// test both read it, so a page that is built but never listed fails a test.
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { routes } from "../../build/patterns.mjs";

// Built HTML that is not a page a person visits. Each rule says why, and the test checks that
// every built file is either listed or matched by one rule.
export const EXCLUDED = [
  { test: (u) => u.startsWith("/dist/"), why: "distributed copies of pages listed elsewhere" },
  { test: (u) => u.startsWith("/gallery/"), why: "redirect to the Playground" },
  { test: (u) => u === "/starter-astro/", why: "redirect to /starter/ (a meta refresh, nothing to measure)" },
  { test: (u) => /^\/playground\/img\//.test(u), why: "image host page, not a page" },
  {
    test: (u) => u.startsWith("/playground/preview/"),
    why: "frames shown inside the Playground; captured by deep link",
  },
  { test: (u) => u.startsWith("/playground/previews/"), why: "frames embedded in the workflow pages" },
];

export function exclusion(url) {
  return EXCLUDED.find((rule) => rule.test(url));
}

// Every built .html file as its site URL ("/docs/card/", "/playground/examples/map-list.html").
export function builtUrls(siteDir) {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".html")) {
        const rel = "/" + relative(siteDir, full).split("\\").join("/");
        found.push(name === "index.html" ? rel.slice(0, -"index.html".length) : rel);
      }
    }
  };
  walk(siteDir);
  return found.sort();
}

const groupOf = (url) => {
  if (url === "/") return "home";
  if (url === "/components/") return "components";
  if (url === "/docs/") return "docs-index";
  if (url.startsWith("/docs/")) return "reference";
  if (/^\/(theme|icons|agent)\//.test(url)) return "tools";
  if (/^\/playground\/examples\/property-/.test(url)) return "property";
  if (url.startsWith("/playground/examples/")) return "examples";
  if (url.startsWith("/playground/")) return "playground";
  return "other";
};

// Group order is the critic's priority order when it cannot open everything.
export const GROUPS = [
  "home",
  "components",
  "tools",
  "playground",
  "examples",
  "property",
  "docs-index",
  "reference",
  "other",
];

export function slug(url) {
  const s = url
    .replace(/^\/|\/$/g, "")
    .replace(/\.html$/, "")
    .replace(/[^a-z0-9]+/gi, "-");
  return s || "home";
}

// [{ url, group, id }] for every page to photograph.
export function pageList(siteDir) {
  const pages = [];
  for (const url of builtUrls(siteDir)) {
    if (exclusion(url)) continue;
    pages.push({ url, group: groupOf(url) });
  }
  // The Playground shows one pattern at a time; each deep link is its own screen.
  for (const route of routes) pages.push({ url: `/playground/#${route.id}`, group: "playground" });
  for (const page of pages) page.id = slug(page.url.replace("#", "/"));
  return pages.sort(
    (a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.url.localeCompare(b.url),
  );
}

// "/docs/*" style globs against the page URL; several globs may be comma separated.
export function matches(url, glob) {
  if (!glob) return true;
  return glob.split(",").some((g) => {
    const re = new RegExp(
      "^" +
        g
          .trim()
          .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
          .replace(/\*/g, ".*") +
        "$",
    );
    return re.test(url);
  });
}
