import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import "../../interactions/strings.js";

const S = globalThis.UniformStrings;
const el = (lang) => ({ closest: () => ({ lang }) });

test("a key resolves from the mount, then the nearest language, then the English default", () => {
  S.define({ "t.hello": "Hello", "t.only": "English only" });
  S.add("fr", { "t.hello": "Bonjour" });
  S.add("fr-CA", { "t.hello": "Allô" });
  assert.equal(S.translator(el("fr-CA"))("t.hello"), "Allô");
  assert.equal(S.translator(el("fr-BE"))("t.hello"), "Bonjour", "region falls back to the base language");
  assert.equal(S.translator(el("de"))("t.hello"), "Hello", "unknown language falls back to English");
  assert.equal(S.translator(el("fr"))("t.only"), "English only", "a missing key falls back to English");
  assert.equal(S.translator(el("fr-CA"), { strings: { "t.hello": "Salut" } })("t.hello"), "Salut");
  assert.equal(S.translator(el("fr"), { defaults: { "t.local": "Local" } })("t.local"), "Local");
});

test("placeholders and plural forms follow the language of the string", () => {
  S.define({ "t.n": { one: "{count} item", other: "{count} items" } });
  S.add("pl", {
    "t.n": { one: "{count} rzecz", few: "{count} rzeczy", many: "{count} rzeczy!", other: "{count} rzeczy?" },
  });
  assert.equal(S.translator(el("en"))("t.n", { count: 1 }), "1 item");
  assert.equal(S.translator(el("en"))("t.n", { count: 1234 }), "1,234 items");
  const pl = S.translator(el("pl"));
  assert.deepEqual(
    [1, 2, 5, 1.5].map((count) => pl("t.n", { count })),
    ["1 rzecz", "2 rzeczy", "5 rzeczy!", "1,5 rzeczy?"],
  );
  assert.equal(
    S.translator(el("de"))("t.n", { count: 2 }),
    "2 items",
    "English plural rules for English text",
  );
  S.define({ "t.p": "{a} and {b}" });
  assert.equal(S.translator(el("en"))("t.p", { a: "x" }), "x and ", "a missing value fills as empty");
});

test("the locale is the nearest lang, never the browser's", () => {
  assert.equal(S.locale(el("fr-ca")), "fr-CA");
  assert.equal(S.locale(el("not a tag")), "en");
  assert.equal(S.locale(undefined, "de"), "de");
});

test("add rejects malformed catalogs and audit lists gaps and typos", () => {
  assert.throws(() => S.add("xx", { k: 3 }), TypeError);
  assert.throws(() => S.add("xx", null), TypeError);
  assert.throws(() => S.add("not a tag", {}), RangeError);
  S.add("it", { "t.hello": "Ciao", "t.helo": "typo" });
  const audit = S.audit("it");
  assert.ok(audit.missing.includes("t.only") && !audit.missing.includes("t.hello"));
  assert.deepEqual(audit.unknown, ["t.helo"]);
});

// Kit scripts never hard-code text a person reads: it comes from the catalog.
test("kit scripts write no literal words to text, labels or validation messages", () => {
  const dir = new URL("../../interactions/", import.meta.url);
  const word = /[A-Za-z]{3,}/;
  const sinks = [
    /\.textContent\s*=\s*(["'`])((?:\\.|(?!\1).)*)\1/g,
    /setAttribute\(\s*["'](?:aria-label|title|alt|placeholder)["']\s*,\s*(["'`])((?:\\.|(?!\1).)*)\1/g,
    /setCustomValidity\(\s*(["'`])((?:\\.|(?!\1).)*)\1/g,
    /\b(?:title|alt)\s*=\s*(["'`])((?:\\.|(?!\1).)*)\1/g,
  ];
  const found = [];
  const files = [...readdirSync(dir), ...readdirSync(new URL("parts/", dir)).map((f) => `parts/${f}`)].filter(
    (f) => f.endsWith(".js"),
  );
  for (const name of files) {
    const text = readFileSync(new URL(name, dir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const sink of sinks)
      for (const m of text.matchAll(sink))
        if (word.test(m[2].replace(/\$\{[^}]*\}/g, ""))) found.push(`${name}: ${m[0]}`);
  }
  assert.deepEqual(found, []);
});

test("loading the catalog again keeps the languages already registered", async () => {
  const vm = await import("node:vm");
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../../interactions/strings.js", import.meta.url), "utf8");
  const scope = { Intl, structuredClone };
  vm.runInNewContext(source, scope);
  scope.UniformStrings.define({ "demo.hello": "Hello" });
  scope.UniformStrings.add("fr", { "demo.hello": "Bonjour" });
  const first = scope.UniformStrings;
  vm.runInNewContext(source, scope);
  assert.equal(scope.UniformStrings, first);
  assert.equal(
    JSON.stringify(scope.UniformStrings.audit("fr")),
    JSON.stringify({ missing: [], unknown: [] }),
  );
});
