import { test } from "@playwright/test";

// The behavior layer ships two ways: dist/interactions.js with every part, and dist/behaviors/core.js plus one
// dist/behaviors/<part>.js per part. eachBundle runs a group of tests once per shape: the page helpers
// (openKitPage, openData) load "interactions.js" as asked in the first run and, in the second, only the core
// and the named parts in its place, so the same assertions hold for a page that loads just what it uses.
let parts = null;
export const behaviorScripts = (scripts) =>
  parts
    ? scripts.flatMap((name) =>
        name === "interactions.js"
          ? ["behaviors/core.js", ...parts.map((part) => `behaviors/${part}.js`)]
          : [name],
      )
    : scripts;

export function eachBundle(names, define) {
  for (const bundle of [null, names])
    test.describe(bundle ? `behaviors/core.js + ${bundle.join(", ")}` : "interactions.js", () => {
      test.beforeEach(() => {
        parts = bundle;
      });
      test.afterEach(() => {
        parts = null;
      });
      define();
    });
}
