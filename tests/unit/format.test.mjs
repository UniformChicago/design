import { test } from "node:test";
import assert from "node:assert/strict";
import "../../interactions/strings.js";
import "../../interactions/format.js";

const F = globalThis.UniformFormat;
const CHICAGO = "2026-10-09T14:30:00-05:00[America/Chicago]";

test("marker prices truncate to three significant digits and never overstate", () => {
  assert.equal(F.markerPrice(999999).text, "$999K");
  assert.equal(F.markerPrice(999999).label, "$999,999");
  assert.equal(F.markerPrice(1000000).text, "$1M");
  assert.equal(F.markerPrice(1999999).text, "$1.99M");
  assert.equal(F.markerPrice(425000).text, "$425K");
  assert.equal(F.markerPrice(950).text, "$950");
  const unit = { K: 1e3, M: 1e6, B: 1e9 };
  for (let value = 100; value < 5e9; value = Math.floor(value * 1.0371) + 7) {
    const { text } = F.markerPrice(value);
    const [, digits, suffix = ""] = /^\$([\d.]+)([KMB]?)$/.exec(text);
    assert.ok(Number(digits) * (unit[suffix] ?? 1) <= value, `${text} overstates ${value}`);
  }
});

test("formatters use the page locale", () => {
  assert.equal(F.number(1234.5, { locale: "de" }), "1.234,5");
  assert.equal(F.currency(1000, { digits: 0 }), "$1,000");
  assert.equal(F.percent(0.065), "6.5%");
  assert.equal(F.compact(1500000), "1.5M");
  assert.equal(
    F.number(1234.5, { scope: { closest: () => ({ lang: "fr" }) } }).replace(/\s/g, " "),
    "1 234,5",
  );
  assert.throws(() => F.number(NaN), TypeError);
  assert.equal(F.raw(450000.5), "450000.5");
});

function fake() {
  const make = () => ({
    children: [],
    attrs: {},
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    replaceChildren(...c) {
      this.children = c;
    },
  });
  const element = make();
  element.ownerDocument = { createElement: make };
  return element;
}

test("four empty states have distinct wording; unknown is an aria-hidden dash plus a hidden word", () => {
  const states = [
    ["unknown", null],
    ["not-applicable", { state: "not-applicable" }],
    ["withheld", { state: "withheld" }],
  ];
  const wording = new Set();
  for (const [kind, value] of states) {
    const element = fake();
    const shown = F.put(element, value, { as: "currency" });
    assert.equal(shown.kind, kind);
    wording.add(shown.text + "|" + (shown.srText ?? ""));
  }
  const unknown = fake();
  F.put(unknown, undefined);
  assert.equal(unknown.children[0].attrs["aria-hidden"], "true");
  assert.equal(unknown.children[0].textContent, "—");
  assert.equal(unknown.children[1].className, "u-sr");
  assert.equal(unknown.children[1].textContent, "Unknown");
  const zero = fake();
  F.put(zero, 0, { as: "currency", digits: 0 });
  assert.equal(zero.children[0].textContent, "$0");
  assert.equal(zero.children[1].textContent, "$0, none");
  wording.add("zero");
  assert.equal(wording.size, 4);
});

test("timestamps keep the record's own zone and name it unambiguously", () => {
  assert.equal(F.dateTime(CHICAGO), "Oct 9, 2026, 2:30 PM Central Time");
  assert.equal(F.time(CHICAGO), "2:30 PM Central Time");
  assert.equal(F.date(CHICAGO), "Oct 9, 2026");
  assert.equal(F.date("2026-10-09"), "Oct 9, 2026");
  assert.equal(F.machine(CHICAGO), "2026-10-09T14:30:00-05:00");
  for (const tz of ["Asia/Tokyo", "America/Los_Angeles"]) {
    process.env.TZ = tz;
    assert.equal(
      F.dateTime(CHICAGO),
      "Oct 9, 2026, 2:30 PM Central Time",
      `viewer zone ${tz} is not assumed`,
    );
  }
  assert.match(F.dateTime("2026-10-09T14:30:00+05:30"), /2:30 PM UTC\+05:30$/);
  assert.match(F.dateTime("2026-10-09T14:30:00Z"), /2:30 PM UTC$/);
  assert.match(
    F.dateTime("2026-10-09T14:30:00-05:00[Mars/Olympus]"),
    /UTC−05:00$/,
    "unknown zone IDs keep the offset",
  );
});

test("timestamps without an offset or with impossible fields are refused", () => {
  for (const bad of ["2026-10-09T14:30:00", "2026-02-30T10:00:00Z", "2026-10-09T25:00:00Z", "tomorrow", ""])
    assert.throws(() => F.dateTime(bad), RangeError, bad);
});

test("number parsing flags ambiguous input instead of guessing", () => {
  assert.deepEqual(F.parseNumber("450,000", "en"), { ok: true, value: 450000 });
  assert.deepEqual(F.parseNumber("450.000", "de"), { ok: true, value: 450000 });
  assert.deepEqual(F.parseNumber("450.000", "en"), { ok: false, reason: "ambiguous" });
  assert.deepEqual(F.parseNumber("6,5", "en", "rate"), { ok: false, reason: "ambiguous" });
  assert.deepEqual(F.parseNumber("6,5", "de", "rate"), { ok: true, value: 6.5 });
  assert.deepEqual(F.parseNumber("", "en"), { ok: false, reason: "empty" });
  assert.deepEqual(F.parseNumber("4,50,000", "en"), { ok: false, reason: "invalid" });
});
