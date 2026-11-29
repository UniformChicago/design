import { test, expect, devices } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pageList, matches } from "../../scripts/visual-critic/pages.mjs";
import { SITE } from "../support/browser.mjs";
import { inPage } from "./in-page.mjs";

// The automated half of the visual gate (docs/visual-gate.md). Every built page from
// scripts/visual-critic/pages.mjs is visited once per width and theme, in one browser context per
// combination, and all checks run in a single page.evaluate (tests/visual/in-page.mjs). The measured
// failures are compared with tests/visual/known-failures.json: an unlisted failure fails its check, and a
// listed pair that no longer fails fails it too, so the list can only shrink.
//
//   npx playwright test --project=visual --grep "visual check (media|icons)"   run some checks
//   VISUAL_PAGES='/docs/card/,/icons/' ...                                      only matching pages
//   VISUAL_ALLOWLIST=shrink ...                                                 drop entries that now pass
//   VISUAL_ALLOWLIST=init ...                                                   first fill, empty list only

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const LIST = join(HERE, "known-failures.json");

export const CHECKS = [
  "opaque",
  "media",
  "icons",
  "grid",
  "identifiers",
  "duplicates",
  "tags",
  "icon-rows",
  "overflow",
  "targets",
];
const THEMES = ["light", "dark"];

const readList = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")) : {});
const key = (check, url) => `${check} ${url}`;

test.describe.configure({ timeout: 25 * 60 * 1000 });

// A failing test restarts the worker, so the measurements are cached in test-results/ (which Playwright
// empties at the start of every run) and the later checks read them instead of visiting the pages again.
let run;
function collect(browser, info, enabled) {
  const file = join(ROOT, "test-results", `visual-lints-${info.project.name}.json`);
  run ??= (async () => {
    if (existsSync(file)) {
      const cached = JSON.parse(readFileSync(file, "utf8"));
      if (enabled.every((c) => c in cached.perCheck)) return cached.failures;
    }
    return doCollect(browser, info, enabled);
  })();
  return run;
}

async function doCollect(browser, info, enabled) {
  const iphone = info.project.name === "visual-iphone";
  const widths = iphone ? [390] : [390, 768, 1440];
  const pages = pageList(join(ROOT, "_site")).filter((p) => matches(p.url, process.env.VISUAL_PAGES));
  expect(pages.length, "pages to visit").toBeGreaterThan(0);
  const failures = [];
  const started = Date.now();
  const combos = widths.flatMap((width) => THEMES.map((theme) => ({ width, theme })));
  await Promise.all(
    combos.map(async ({ width, theme }) => {
      // The phone width is a real phone profile (touch, coarse pointer), so tap-target rules apply.
      const { defaultBrowserType, ...profile } =
        width === 390 ? devices[iphone ? "iPhone 15" : "Pixel 7"] : devices["Desktop Chrome"];
      const context = await browser.newContext({
        ...profile,
        viewport: { width, height: width === 390 ? 844 : 900 },
        deviceScaleFactor: 1,
        colorScheme: theme,
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      for (const p of pages) {
        const page = await context.newPage();
        try {
          const response = await page.goto(SITE + p.url, { waitUntil: "load" });
          if (response && response.status() >= 400) throw new Error(`${p.url} answered ${response.status()}`);
          const found = await page.evaluate(inPage, { enabled, width });
          for (const f of found) failures.push({ page: p.url, width, theme, ...f });
        } finally {
          await page.close();
        }
      }
      await context.close();
    }),
  );
  const seconds = Math.round((Date.now() - started) / 1000);
  const perCheck = Object.fromEntries(
    enabled.map((c) => [
      c,
      {
        failures: failures.filter((f) => f.check === c).length,
        pages: new Set(failures.filter((f) => f.check === c).map((f) => f.page)).size,
      },
    ]),
  );
  mkdirSync(join(ROOT, "test-results"), { recursive: true });
  writeFileSync(
    join(ROOT, "test-results", `visual-lints-${info.project.name}.json`),
    JSON.stringify({ seconds, pages: pages.length, perCheck, failures }, null, 1),
  );
  console.log(
    `visual lints (${info.project.name}): ${pages.length} pages x ${combos.length} combinations in ${seconds}s`,
  );
  for (const [c, n] of Object.entries(perCheck))
    console.log(`  ${c}: ${n.failures} failures on ${n.pages} pages`);
  return failures;
}

// Which checks this run covers: --grep and --grep-invert against each check's title.
function enabledChecks(info) {
  const lists = (v) => [v].flat().filter(Boolean);
  const grep = lists(info.config.grep);
  const invert = lists(info.config.grepInvert);
  const title = (c) => `[${info.project.name}] visual check ${c}`;
  const picked = CHECKS.filter(
    (c) => grep.every((g) => g.test(title(c))) && !invert.some((g) => g.test(title(c))),
  );
  return picked.length ? picked : CHECKS;
}

const lines = (list) =>
  list
    .slice(0, 80)
    .map((f) => `  ${f.page} @${f.width} ${f.theme} ${f.selector}: ${f.value}`)
    .join("\n") +
  (list.length > 80 ? `\n  ... and ${list.length - 80} more (test-results/visual-lints-*.json)` : "");

for (const check of CHECKS) {
  test(`visual check ${check}`, async ({ browser }, info) => {
    const enabled = enabledChecks(info);
    const failures = await collect(browser, info, enabled);
    const mine = failures.filter((f) => f.check === check);
    const allowed = new Set((readList()[info.project.name] || []).filter((e) => e.startsWith(check + " ")));
    const actual = new Set(mine.map((f) => key(check, f.page)));
    const fresh = mine.filter((f) => !allowed.has(key(check, f.page)));
    const fixed = [...allowed].filter((e) => !actual.has(e));

    const mode = process.env.VISUAL_ALLOWLIST;
    if (mode === "init" || mode === "shrink") {
      const all = readList();
      const current = new Set(all[info.project.name] || []);
      if (mode === "init") {
        expect(
          [...current].filter((e) => e.startsWith(check + " ")),
          "init only fills a check that has no entries",
        ).toEqual([]);
        for (const e of actual) current.add(e);
      } else for (const e of fixed) current.delete(e);
      all[info.project.name] = [...current].sort();
      // Two-space JSON, the repo format, so prettier --check passes after a shrink.
      writeFileSync(LIST, JSON.stringify(all, null, 2) + "\n");
      return;
    }
    expect(
      fresh,
      `new ${check} failures (fix them; do not add to the allowlist):\n${lines(fresh)}\n`,
    ).toEqual([]);
    expect(
      fixed,
      `${check} now passes on these pages: remove them from tests/visual/known-failures.json (or run VISUAL_ALLOWLIST=shrink)`,
    ).toEqual([]);
  });
}

test("visual allowlist is sorted, unique and names real checks and pages", async () => {
  const pages = new Set(pageList(join(ROOT, "_site")).map((p) => p.url));
  for (const [project, entries] of Object.entries(readList())) {
    expect(["visual", "visual-iphone"], "project key").toContain(project);
    expect(entries, `${project} sorted and unique`).toEqual([...new Set(entries)].sort());
    for (const e of entries) {
      const [check, url, ...rest] = e.split(" ");
      expect(rest, e).toEqual([]);
      expect(CHECKS, e).toContain(check);
      expect(pages.has(url), `${e}: page exists`).toBe(true);
    }
  }
});
