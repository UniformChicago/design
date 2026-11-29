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
  // The high end of a range rounds up, so a range never understates what its members cost.
  assert.equal(F.markerPrice(560999, { round: "up" }).text, "$561K");
  assert.equal(F.markerPrice(560999, { round: "up" }).label, "$560,999");
  assert.equal(F.markerPrice(1295000, { round: "up" }).text, "$1.3M");
  assert.equal(F.markerPrice(1290000, { round: "up" }).text, "$1.29M");
  assert.equal(F.markerPrice(310000, { round: "up" }).text, "$310K");
  assert.equal(F.markerPrice(999999, { round: "up" }).text, "$1M");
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

test("four empty states have distinct wording; unknown is the visible word Unknown", () => {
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
  // Unknown is words anyone can see, like not-applicable and withheld; no dash stands in for them.
  assert.equal(unknown.textContent, "Unknown");
  assert.equal(unknown.children.length, 0);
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

// Reads a compact currency label back to a number in the label's own locale, so a sweep can compare it with
// the value it was made from.
function readCompact(text, locale) {
  const symbols = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const decimal = symbols.find((p) => p.type === "decimal").value;
  const group = symbols.find((p) => p.type === "group").value;
  const escape = (value) => value.replace(/[.]/g, "\\.");
  const scales = new Map();
  for (let exponent = 3; exponent <= 12; exponent++) {
    const parts = new Intl.NumberFormat(locale, { notation: "compact" }).formatToParts(10 ** exponent);
    const word = parts.find((p) => p.type === "compact")?.value;
    if (word) scales.set(word, 10 ** exponent / Number(parts.find((p) => p.type === "integer").value));
  }
  const number = new RegExp(`\\d+(?:${escape(group)}\\d{3})*(?:${escape(decimal)}\\d+)?`).exec(text)[0];
  const word = text.replace(number, "").replace(/US\$|\$US|\$|[\s  ]/g, "");
  assert.ok(word === "" || scales.has(word), `${text}: unknown suffix ${word} in ${locale}`);
  return Number(number.split(group).join("").replace(decimal, ".")) * (scales.get(word) ?? 1);
}
const SWEEP = [
  999, 1000, 1999, 9999, 19999, 99999, 999999, 1000001, 1999999, 12345678, 999999999, 1999999999,
];

test("marker prices never overstate in any locale, and callers cannot change that", () => {
  for (const locale of ["en", "de", "fr", "ja", "es", "pt-BR", "ko"])
    for (const value of SWEEP) {
      const { text } = F.markerPrice(value, { locale });
      assert.ok(readCompact(text, locale) <= value, `${locale}: ${text} overstates ${value}`);
    }
  // Caller options cannot loosen the notation, the three digits or the rounding.
  const hostile = {
    notation: "standard",
    roundingMode: "halfExpand",
    maximumSignificantDigits: 7,
    minimumFractionDigits: 2,
  };
  assert.equal(F.markerPrice(999999, hostile).text, "$999K");
  assert.equal(F.markerPrice(1999999, hostile).text, "$1.99M");
  assert.equal(F.markerPrice(999999.99, { notation: "compact", roundingMode: "ceil" }).label, "$999,999.99");
  assert.equal(
    F.markerPrice(999999.999, { currency: "USD" }).label,
    "$999,999.99",
    "the label is not rounded up",
  );
});

test("a date-only value that is not on the calendar is refused, never rolled over", () => {
  for (const bad of ["2026-02-30", "2026-04-31", "2026-13-01", "2026-00-10", "2026-02-29", "2026-06-00"])
    assert.throws(() => F.date(bad), RangeError, bad);
  assert.equal(F.date("2028-02-29"), "Feb 29, 2028", "a real leap day is accepted");
  assert.equal(F.date("2026-02-28"), "Feb 28, 2026");
});

test("an offset that disagrees with the zone is not silently re-zoned", () => {
  // January in Chicago is UTC-6; -05:00 is wrong for it.
  const wrong = "2026-01-09T14:30:00-05:00[America/Chicago]";
  assert.equal(F.dateTime(wrong), "Jan 9, 2026, 2:30 PM UTC−05:00", "the stated offset is shown");
  assert.equal(F.machine(wrong), "2026-01-09T14:30:00-05:00");
  assert.equal(F.parseTimestamp(wrong).zone, null);
  assert.throws(() => F.dateTime("2026-01-09T14:30:00-05:00[!America/Chicago]"), RangeError);
  assert.throws(() => F.time("2026-01-09T14:30:00-05:00[!America/Chicago]"), RangeError);
  assert.throws(
    () => F.dateTime("2026-10-09T14:30:00-05:00[!Mars/Olympus]"),
    RangeError,
    "a critical unknown zone",
  );
  // The matching offset keeps its zone, with or without the critical flag.
  assert.equal(F.dateTime("2026-01-09T14:30:00-06:00[America/Chicago]"), "Jan 9, 2026, 2:30 PM Central Time");
  assert.equal(
    F.dateTime("2026-01-09T14:30:00-06:00[!America/Chicago]"),
    "Jan 9, 2026, 2:30 PM Central Time",
  );
  assert.equal(F.dateTime("2026-07-09T14:30:00-05:00[America/Chicago]"), "Jul 9, 2026, 2:30 PM Central Time");
  assert.equal(
    F.dateTime("2026-10-09T14:30:00+05:30[Asia/Kolkata]"),
    "Oct 9, 2026, 2:30 PM India Standard Time",
  );
  // A critical unknown suffix tag is an error; an ordinary one is ignored.
  assert.throws(() => F.dateTime("2026-10-09T14:30:00Z[!foo=bar]"), RangeError);
  assert.match(F.dateTime("2026-10-09T14:30:00Z[u-ca=hebrew]"), /UTC$/);
});

test("the two 1:30 AM instants of a fall-back hour read differently", () => {
  const first = "2026-11-01T01:30:00-05:00[America/Chicago]";
  const second = "2026-11-01T01:30:00-06:00[America/Chicago]";
  assert.notEqual(F.time(first), F.time(second));
  assert.equal(F.time(first), "1:30 AM Central Daylight Time");
  assert.equal(F.time(second), "1:30 AM Central Standard Time");
  assert.match(F.dateTime(first), /Central Daylight Time$/);
  assert.match(F.dateTime(second), /Central Standard Time$/);
  assert.equal(F.date(first), "Nov 1, 2026", "a date carries no zone name");
  // Times that happen once keep the short generic name.
  assert.equal(F.time("2026-11-01T03:30:00-06:00[America/Chicago]"), "3:30 AM Central Time");
  assert.equal(F.time("2026-11-01T00:30:00-05:00[America/Chicago]"), "12:30 AM Central Time");
  assert.equal(F.time("2026-03-08T03:30:00-05:00[America/Chicago]"), "3:30 AM Central Time");
  assert.equal(F.time("2026-10-09T14:30:00-05:00[America/Chicago]"), "2:30 PM Central Time");
  // The same holds in a zone that changes clocks the other way and in another language.
  const sydney = [
    "2026-04-05T02:30:00+11:00[Australia/Sydney]",
    "2026-04-05T02:30:00+10:00[Australia/Sydney]",
  ];
  assert.notEqual(F.time(sydney[0]), F.time(sydney[1]));
  assert.notEqual(F.time(first, { locale: "de" }), F.time(second, { locale: "de" }));
});
