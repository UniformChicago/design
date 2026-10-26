import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { behaviorSource } from "../support/behaviors.mjs";

// The marker grammar: what a marker says for one record or a group, and how groups form. It is pure
// screen-space and text logic, so it is the same whatever tile provider or renderer draws the map.
class Element {
  attrs = {};
  children = [];
  className = "";
  textContent = "";
  setAttribute(key, value) {
    this.attrs[key] = value;
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  set innerHTML(value) {
    throw new Error(`innerHTML assigned: ${value}`);
  }
}
function load({ format = false } = {}) {
  const scope = { document: { createElement: () => new Element() }, matchMedia: () => ({ matches: false }) };
  if (format) vm.runInNewContext(behaviorSource("format"), scope);
  vm.runInNewContext(behaviorSource("map-list"), scope);
  return scope.UniformMapList.grammar;
}
const lang = (tag) => ({ closest: () => ({ lang: tag }) });
const record = (id, price, extra = {}) => ({
  id,
  title: `Home ${id}`,
  label: price === undefined ? "Ask" : `$${price}`,
  price,
  currency: "USD",
  location: [41.9, -87.6],
  ...extra,
});

for (const format of [false, true])
  test(`a group of priced records says its price range${format ? " (through format.js)" : ""}`, () => {
    const grammar = load({ format });
    const t = grammar.translate(lang("en"));
    const single = grammar.summarize([record("a", 310000)], t);
    assert.deepEqual([single.text, single.label], ["$310K", "$310,000"]);
    // Never rounded up: $999,999 reads $999K.
    assert.equal(grammar.summarize([record("z", 999999)], t).text, "$999K");
    const range = grammar.summarize([record("a", 560000), record("b", 310000), record("c", 425000)], t);
    assert.deepEqual([range.text, range.label, range.range], ["$310K–$560K", "$310,000–$560,000", true]);
    // Equal prices are one price, not a range of one value.
    assert.equal(grammar.summarize([record("a", 310000), record("b", 310000)], t).text, "$310K");
  });

test("a group says its count when a price is missing or currencies differ", () => {
  const grammar = load();
  const t = grammar.translate(lang("en"));
  for (const members of [
    [record("a", 310000), record("b", undefined)],
    [record("a", 310000), record("b", 400000, { currency: "EUR" })],
    [record("a", 1), record("b", 2), record("c", Number.NaN)],
  ]) {
    const summary = grammar.summarize(members, t);
    assert.deepEqual([summary.text, summary.label, summary.range], [String(members.length), null, false]);
  }
  assert.equal(
    grammar.summarize([record("a", undefined)], t).text,
    "Ask",
    "a lone record without a price keeps its label",
  );
});

test("prices and ranges follow the language of the page, and the joiner is a catalog string", () => {
  const grammar = load();
  const german = grammar.translate(lang("de-DE"));
  const text = grammar.summarize(
    [record("a", 310000, { currency: "EUR" }), record("b", 560000, { currency: "EUR" })],
    german,
  ).text;
  assert.match(text, /310.*€.*–.*560.*€/u);
  const custom = grammar.translate(lang("en"), { strings: { "map.range": "{from} to {to}" } });
  assert.equal(grammar.summarize([record("a", 310000), record("b", 560000)], custom).text, "$310K to $560K");
});

test("a marker is a named button with its text, count and range in the accessible name", () => {
  const grammar = load();
  const t = grammar.translate(lang("en"));
  const one = new Element();
  grammar.fillMarker(one, [record("a", 310000)], t);
  assert.equal(one.className, "u-map-marker");
  assert.equal(one.textContent, "$310K");
  assert.equal(one.attrs["aria-label"], "Select Home a, $310,000");
  const group = new Element();
  grammar.fillMarker(group, [record("a", 310000), record("b", 560000)], t);
  assert.equal(group.className, "u-map-marker u-map-marker--cluster u-map-marker--range");
  assert.equal(group.textContent, "$310K–$560K");
  assert.equal(group.attrs["aria-label"], "2 properties, $310,000–$560,000. Expand group");
  const count = new Element();
  grammar.fillMarker(count, [record("a", 1), record("b", undefined)], t);
  assert.equal(count.className, "u-map-marker u-map-marker--cluster");
  assert.equal(count.textContent, "2");
  assert.equal(count.attrs["aria-label"], "2 properties. Expand group");
});

test("status draws the shared glyph chip and joins the accessible name; it is never color alone", () => {
  const grammar = load();
  const t = grammar.translate(lang("en"));
  for (const [word, role] of [
    ["ok", "success"],
    ["warn", "warning"],
    ["danger", "danger"],
    ["info", "info"],
    ["SUCCESS", "success"],
  ]) {
    const marker = new Element();
    grammar.fillMarker(marker, [record("a", 1, { status: word, statusLabel: "Pending" })], t);
    const [chip] = marker.children;
    assert.equal(chip.className, "u-map-marker__status");
    assert.equal(chip.attrs["aria-hidden"], "true");
    assert.equal(chip.children[0].className, "u-status");
    assert.equal(chip.children[0].attrs["data-u-status"], role);
    assert.match(marker.attrs["aria-label"], /\. Pending$/);
  }
  const plain = new Element();
  grammar.fillMarker(plain, [record("a", 1, { status: "unheard-of" })], t);
  assert.deepEqual(plain.children, [], "an unknown status adds no glyph");
  const words = new Element();
  grammar.fillMarker(words, [record("a", 1, { status: "danger" })], t);
  assert.match(
    words.attrs["aria-label"],
    /\. Status: problem$/,
    "without a label the role has catalog words",
  );
  const mixed = new Element();
  grammar.fillMarker(mixed, [record("a", 1, { status: "ok" }), record("b", 2, { status: "danger" })], t);
  assert.deepEqual(mixed.children, [], "a group of different statuses shows none");
  const same = new Element();
  grammar.fillMarker(same, [record("a", 1, { status: "warn" }), record("b", 2, { status: "warning" })], t);
  assert.equal(same.children[0].children[0].attrs["data-u-status"], "warning");
});

test("grouping uses pixel positions alone, so every tile provider groups the same", () => {
  const grammar = load();
  const points = [
    { id: "a", x: 0, y: 0 },
    { id: "b", x: 100, y: 0 },
    { id: "c", x: 400, y: 0 },
  ];
  const groups = (width, height) =>
    Array.from(grammar.clusterPoints(points, width, height), (group) =>
      Array.from(group, (point) => point.id).join(""),
    );
  assert.deepEqual(groups(), ["ab", "c"]);
  assert.deepEqual(groups(50, 52), ["a", "b", "c"]);
  assert.deepEqual(groups(500, 52), ["abc"]);
});

test("every marker is at least a 44px target", () => {
  const css = readFileSync(new URL("../../components/src/map-marker.css", import.meta.url), "utf8");
  const rule = (selector) =>
    new RegExp(`${selector.replace(/[.[\]]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  assert.match(rule(".u-map-marker"), /min-block-size: 44px/);
  assert.match(rule(".u-map-marker"), /min-inline-size: 44px/);
  assert.match(rule(".u-map-marker"), /height: 44px/);
  assert.match(rule(".u-map-marker--cluster"), /height: 48px/);
  assert.doesNotMatch(css, /\.u-map-marker[^{]*\{[^}]*(?:height|block-size): (?:[0-3]\d|4[0-3])px/);
});
