#!/usr/bin/env node
// Scaffold a component: CSS source, catalog fragment, example markup and a cross-engine spec, and with
// --behavior a behavior part (interactions/parts/<id>.js) that the fragment owns.
//   node scripts/new-component.mjs <id> [--module core|app|site|widgets|map] [--title "Title"] [--behavior]
// Safe to re-run: an existing file is left alone and reported, never overwritten.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MODULES, introducedVersion } from "../build/catalog.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const [id] = process.argv.slice(2);
const option = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : fallback;
};
if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id || "")) {
  console.error(
    "Usage: new-component.mjs <id> [--module core|app|site|widgets|map] [--title Title] [--behavior]",
  );
  process.exit(2);
}
const module = option("module", "core");
if (!MODULES.includes(module)) {
  console.error(`--module must be one of ${MODULES.join(", ")}`);
  process.exit(2);
}
const title = option(
  "title",
  id.replace(/(^|-)([a-z])/g, (_, gap, c) => (gap ? " " : "") + c.toUpperCase()),
);
const block = `u-${id}`;
const behavior = process.argv.includes("--behavior");
const part = `interactions/parts/${id}.js`;
// Optional modules load after design.css, as on a real page.
const extra = ["widgets", "map"].includes(module)
  ? `<link rel="stylesheet" href="/dist/${module}.css" />`
  : "";

const files = {
  [`components/src/${id}.css`]: `/* ${title}. Styles reference --u-* tokens only; state comes from ARIA or data-u-state. */
.${block} {
}
`,
  [`catalog/components/${id}.json`]:
    JSON.stringify(
      {
        id,
        title,
        purpose: "TODO: one sentence on what this component is for.",
        maturity: "preview",
        source: `catalog/examples/${id}.html`,
        states: ["default"],
        requirements: ["TODO: the native element and accessible name this component needs."],
        customization: ["TODO: the --u-* properties and variants an adopter may change."],
        dependencies: [
          module === "core" || module === "app" || module === "site" ? "design.css" : `${module}.css`,
        ],
        limitations: ["TODO: what is not verified yet."],
        verification: ["npm run gate"],
        introduced: introducedVersion(ROOT),
        module,
        css: [`${id}.css`],
        blocks: [block],
        ...(behavior && { behavior: [part] }),
      },
      null,
      2,
    ) + "\n",
  ...(behavior && {
    // Shipped as dist/behaviors/<id>.js and in dist/interactions.js by build/behaviors.mjs, which documents strings(), register() and api.
    [part]: `// ${title}: enhances each .${block} when UniformInteractions.mount() runs. The markup works without it.
register("${id}", ".${block}", (element, { options, listen, cleanups }) => {
  // TODO: add listeners with listen(target, event, fn) and other teardown to cleanups. Text a person reads
  // comes from strings({ "${id}.<key>": "English" }) through translate(element, options).
});
`,
  }),
  [`catalog/examples/${id}.html`]: `<div class="${block}">${title}</div>\n`,
  [`tests/components/${id}.spec.mjs`]: `import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const markup = readFileSync(new URL("../../catalog/examples/${id}.html", import.meta.url), "utf8");
const page = (theme) =>
  \`<!doctype html><html lang="en" data-u-theme="\${theme}"><head><link rel="stylesheet" href="/dist/design.css" />${extra}</head><body class="u-root"><main>\${markup}</main></body></html>\`;

for (const theme of ["dark", "light"])
  test(\`${id}: no axe violations in the \${theme} theme\`, async ({ page: p }) => {
    await p.goto("/dist/vars.css") // any same-origin file: the page content is set below;
    await p.setContent(page(theme), { waitUntil: "load" });
    const { violations } = await new AxeBuilder({ page: p }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

test("${id}: renders without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const p = await context.newPage();
  await p.goto("/dist/vars.css") // any same-origin file: the page content is set below;
  await p.setContent(page("dark"), { waitUntil: "load" });
  await expect(p.locator(".${block}").first()).toBeVisible();
  await context.close();
});
`,
};
for (const [path, content] of Object.entries(files)) {
  const target = join(ROOT, path);
  if (existsSync(target)) {
    console.log(`kept      ${path}`);
    continue;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
  console.log(`created   ${path}`);
}
console.log(
  `\nNext: fill the TODOs, style .${block}${behavior ? `, write the behavior in ${part}` : ""}, then run npm run gate.`,
);
