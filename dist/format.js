// Uniform formatters: numbers, money, dates and number parsing through Intl in the page locale (the nearest [lang]).
// Values stay raw in data and URLs; these only produce what a person reads. Works with or without strings.js.
(function (root) {
  // English defaults for the few words this file writes. UniformStrings.add() overrides any of them.
  const EN = {
    "format.unknown": "Unknown",
    "format.notApplicable": "Not applicable",
    "format.zero": "{amount}, none",
    "format.withheld": "Withheld",
    "format.utc": "UTC",
    "format.utcOffset": "UTC{offset}",
  };
  root.UniformStrings?.define(EN);
  const words = (scope, o = {}) =>
    root.UniformStrings
      ? root.UniformStrings.translator(scope, { ...o, defaults: EN })
      : (key, v = {}) => (o.strings?.[key] ?? EN[key]).replace(/\{(\w+)\}/g, (_, name) => v[name] ?? "");

  const locale = (scope, override) => {
    const found =
      override ||
      scope?.closest?.("[lang]:not([lang=''])")?.lang ||
      scope?.documentElement?.lang ||
      root.document?.documentElement?.lang;
    try {
      return Intl.getCanonicalLocales(found || "en")[0];
    } catch {
      return "en";
    }
  };
  const cache = new Map();
  const memo = (Type, tag, options) => {
    const key = `${Type.name}|${tag}|${JSON.stringify(options)}`;
    if (!cache.has(key)) cache.set(key, new Type(tag, options));
    return cache.get(key);
  };
  const finite = (value) => {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError("Expected a finite number");
    return value;
  };
  // Every formatter takes (value, options) and reads options.locale, else options.scope's [lang].
  const split = ({ locale: tag, scope, ...rest } = {}) => [locale(scope, tag), rest];
  const number = (value, options) => {
    const [tag, rest] = split(options);
    return memo(Intl.NumberFormat, tag, rest).format(finite(value));
  };
  const currency = (value, { currency: code = "USD", digits, ...options } = {}) =>
    number(value, {
      style: "currency",
      currency: code,
      ...(digits === undefined ? null : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
      ...options,
    });
  const percent = (fraction, options) =>
    number(fraction, { style: "percent", maximumFractionDigits: 2, ...options });
  const compact = (value, options) =>
    number(value, { notation: "compact", maximumFractionDigits: 1, ...options });

  // Keep three significant digits by dropping the rest (or, for the high end of a range, by rounding up so it
  // never understates), whatever the engine does with roundingMode.
  const truncate = (value, digits, up) => {
    if (!value) return 0;
    let exponent = Math.floor(Math.log10(Math.abs(value)));
    if (10 ** (exponent + 1) <= Math.abs(value)) exponent++;
    if (10 ** exponent > Math.abs(value)) exponent--;
    const step = 10 ** (exponent - digits + 1);
    return Math[up ? "ceil" : "trunc"](value / step) * step;
  };
  // A marker price never overstates: $999,999 reads $999K. `label` is the full value for assistive technology.
  // The high end of a price range passes round: "up", so $560,999 reads $561K and the range never understates
  // what its members cost; a single price and the low end always round down.
  function markerPrice(value, { currency: code = "USD", round = "down", ...options } = {}) {
    finite(value);
    const whole = Number.isInteger(value) ? 0 : undefined;
    // Caller options come first: the notation, digits and rounding that keep a price honest are not theirs.
    return {
      text: currency(truncate(value, 3, round === "up"), {
        ...options,
        currency: code,
        notation: "compact",
        maximumSignificantDigits: 3,
        roundingMode: "trunc",
      }),
      label: currency(value, {
        currency: code,
        locale: options.locale,
        scope: options.scope,
        minimumFractionDigits: whole,
        maximumFractionDigits: whole,
        roundingMode: "trunc",
      }),
    };
  }

  // Four empty values, four wordings (unknown, not-applicable, zero, withheld), each in words anyone can see.
  function empty(kind, options = {}) {
    const t = words(options.scope, options);
    if (kind === "unknown") return { kind, text: t("format.unknown") };
    if (kind === "not-applicable") return { kind, text: t("format.notApplicable") };
    if (kind === "withheld") return { kind, text: t("format.withheld") };
    if (kind === "zero")
      return { kind, text: options.amount, srText: t("format.zero", { amount: options.amount }) };
    throw new RangeError(`Unknown empty state: ${kind}`);
  }
  // Writes a value (finite number, or null/undefined for unknown) or { state } into an element; `as` picks the
  // format: number (default), currency, percent, compact or price (marker price).
  function put(element, value, { as = "number", ...options } = {}) {
    options = { scope: element, ...options };
    let shown;
    if (value && typeof value === "object") shown = empty(value.state, options);
    else if (value == null || !Number.isFinite(value)) shown = empty("unknown", options);
    else {
      const make = { number, currency, percent, compact, price: (v, o) => markerPrice(v, o).text }[as];
      if (!make) throw new RangeError(`Unknown format: ${as}`);
      const text = make(value, options);
      shown =
        value === 0 && as === "currency"
          ? empty("zero", { ...options, amount: text })
          : { kind: "value", text };
    }
    if (shown.srText) {
      const visible = element.ownerDocument.createElement("span");
      const hidden = element.ownerDocument.createElement("span");
      visible.setAttribute("aria-hidden", "true");
      visible.textContent = shown.text;
      hidden.className = "u-sr";
      hidden.textContent = shown.srText;
      element.replaceChildren(visible, hidden);
    } else element.textContent = shown.text;
    return shown;
  }

  // RFC 9557 timestamps carry a zone: 2026-10-09T14:30:00-05:00[America/Chicago]. The record's own zone is
  // always the one shown; the viewer's zone is never assumed. A timestamp with no offset is refused.
  const real = (year, month, day) => {
    const check = new Date(Date.UTC(year, month - 1, day));
    return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  };
  const STAMP =
    /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|z|[+-]\d{2}:\d{2})(?:\[(!?)([A-Za-z0-9_+\-./]+)\])?(?:\[(?!!)[^\]]*\])*$/;
  function parseTimestamp(text) {
    const m = STAMP.exec(String(text).trim());
    if (!m)
      throw new RangeError(
        "Expected an RFC 9557 timestamp such as 2026-10-09T14:30:00-05:00[America/Chicago]",
      );
    const [year, month, day, hour, minute] = m.slice(1, 6).map(Number);
    const second = Number(m[6] ?? 0);
    const sign = m[8][0] === "-" ? -1 : 1;
    const [oh = 0, om = 0] = /^[Zz]$/.test(m[8]) ? [] : m[8].slice(1).split(":").map(Number);
    const wall = Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
      Math.floor(Number((m[7] ?? "0").padEnd(3, "0").slice(0, 3))),
    );
    if (!real(year, month, day) || hour > 23 || minute > 59 || second > 59 || oh > 23 || om > 59)
      throw new RangeError(`Not a real date and time: ${text}`);
    const offset = sign * (oh * 60 + om);
    const instant = new Date(wall - offset * 60000);
    let zone = m[10] ?? null;
    // The offset and the zone must agree: a critical zone ([!Zone]) that does not is refused, else the offset wins.
    if (zone && zoneOffset(zone, instant.getTime()) !== offset) {
      if (m[9]) throw new RangeError(`The offset does not match the zone: ${text}`);
      zone = null;
    }
    return { instant, offset, zone };
  }
  // The zone's UTC offset in minutes at a time, or undefined for an unknown zone.
  function zoneOffset(zone, time) {
    try {
      const name = memo(Intl.DateTimeFormat, "en", { timeZone: zone, timeZoneName: "longOffset" })
        .formatToParts(time)
        .find((part) => part.type === "timeZoneName").value;
      const [, sign, hours = 0, minutes = 0] = /^GMT(?:([+−-])(\d{1,2})(?::(\d{2}))?)?$/.exec(name);
      return (sign === "+" ? 1 : sign ? -1 : 0) * (hours * 60 + +minutes);
    } catch {
      return undefined;
    }
  }
  // True when the zone shows this wall time twice (clocks went back).
  const repeated = (zone, time, offset) =>
    [-1, 1].some((day) => {
      const other = zoneOffset(zone, time + day * 864e5);
      return other !== offset && zoneOffset(zone, time + (offset - other) * 6e4) === other;
    });
  const FIELDS = {
    date: { year: "numeric", month: "short", day: "numeric" },
    time: { hour: "numeric", minute: "2-digit" },
  };
  // Formats a timestamp in its own zone, naming the zone unambiguously ("Central Time", never "CST").
  // options.fields overrides the Intl date and time fields.
  function stamp(input, parts, options = {}) {
    const [tag, rest] = split(options);
    const { instant, offset, zone } = parseTimestamp(input);
    const fields = rest.fields ?? Object.assign({}, ...parts.map((part) => FIELDS[part]));
    if (zone) {
      try {
        return memo(Intl.DateTimeFormat, tag, {
          ...fields,
          timeZone: zone,
          ...(rest.zoneName === false
            ? null
            : { timeZoneName: repeated(zone, instant.getTime(), offset) ? "long" : "longGeneric" }),
        }).format(instant);
      } catch {
        // An unknown zone ID falls through to the written offset.
      }
    }
    const shifted = new Date(instant.getTime() + offset * 60000);
    const text = memo(Intl.DateTimeFormat, tag, { ...fields, timeZone: "UTC" }).format(shifted);
    if (rest.zoneName === false) return text;
    const t = words(options.scope, options);
    const clock = `${String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0")}:${String(Math.abs(offset) % 60).padStart(2, "0")}`;
    const label = offset
      ? t("format.utcOffset", { offset: `${offset < 0 ? "−" : "+"}${clock}` })
      : t("format.utc");
    return `${text} ${label}`;
  }
  // A calendar date (2026-10-09) has no zone and is never shifted.
  function date(input, options) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(input).trim())) {
      const [year, month, day] = String(input).split("-").map(Number);
      const [tag] = split(options);
      if (!real(year, month, day)) throw new RangeError(`Not a real date: ${input}`);
      return memo(Intl.DateTimeFormat, tag, { ...FIELDS.date, timeZone: "UTC" }).format(
        Date.UTC(year, month - 1, day),
      );
    }
    return stamp(input, ["date"], { zoneName: false, ...options });
  }
  // The value for a <time datetime> attribute: the timestamp without the bracketed zone.
  function machine(input) {
    parseTimestamp(input);
    return String(input).trim().replace(/\[.*$/, "");
  }

  // Raw values are what data, URLs and attributes hold: plain digits, "." as the decimal mark.
  const raw = (value) => String(finite(value));

  function numberSymbols(tag) {
    const format = memo(Intl.NumberFormat, tag);
    const parts = format.formatToParts(-12345.6);
    const find = (type) => parts.find((part) => part.type === type)?.value;
    return {
      group: find("group") ?? "",
      decimal: find("decimal") ?? ".",
      minus: find("minusSign") ?? "-",
      digits: Array.from({ length: 10 }, (_, digit) => format.format(digit)),
    };
  }
  const SPACES = /[\s\u00a0\u202f]/g;

  // Parse typed text in the page locale; never guesses. Failure reasons: empty, invalid, ambiguous.
  // kind "whole": whole units, grouping optional; kind "rate": a plain decimal.
  function parseNumber(text, tag, kind = "whole", currencySymbol = "") {
    const fail = (reason) => ({ ok: false, reason });
    tag = locale(null, tag);
    const symbols = numberSymbols(tag);
    let value = String(text).trim();
    if (currencySymbol) value = value.split(currencySymbol).join("").trim();
    if (!value) return fail("empty");
    const ascii = [...value].map((char) => {
      const digit = symbols.digits.indexOf(char);
      return digit >= 0 ? String(digit) : char;
    });
    let negative = false;
    if (ascii[0] === "-" || ascii[0] === symbols.minus) {
      negative = true;
      ascii.shift();
    }
    let body = ascii.join("");
    const groupIsSpace = symbols.group !== "" && !symbols.group.replace(SPACES, "");
    if (groupIsSpace) body = body.replace(SPACES, symbols.group);
    const decimal = symbols.decimal;
    const group = symbols.group;
    const allowed = new Set([..."0123456789", decimal, ...(group ? [group] : [])]);
    if (!body || [...body].some((char) => !allowed.has(char))) return fail("invalid");
    const decimals = body.split(decimal).length - 1;
    if (decimals > 1) return fail("invalid");
    const groups = group ? body.split(group).length - 1 : 0;
    const finish = (digits) => ({ ok: true, value: (negative ? -1 : 1) * Number(digits) });

    if (kind === "rate") {
      if (groups) {
        // "6,5" in a locale that groups with commas: a decimal comma or a typo, so ask.
        return decimals || !/^\d+\D\d+$/.test(body) ? fail("invalid") : fail("ambiguous");
      }
      if (!/\d/.test(body)) return fail("invalid");
      return finish(body.replace(decimal, "."));
    }

    if (decimals) {
      // "450.000" could be a foreign thousands separator; anything else is plainly not a whole amount.
      return /^\d{1,3}(\D\d{3})+$/.test(body) && !groups ? fail("ambiguous") : fail("invalid");
    }
    const digits = group ? body.split(group).join("") : body;
    if (!/^\d+$/.test(digits)) return fail("invalid");
    if (groups) {
      // Grouping must be the locale's own ("450,000", never "450,00" or "4,50,000").
      const toAscii = (value) =>
        [...value]
          .map((char) => (symbols.digits.includes(char) ? symbols.digits.indexOf(char) : char))
          .join("");
      const expected = toAscii(
        memo(Intl.NumberFormat, tag, { useGrouping: "always", maximumFractionDigits: 0 }).format(
          Number(digits),
        ),
      );
      const same = (value) => (groupIsSpace ? value.replace(SPACES, group) : value);
      if (same(body) !== same(expected)) return fail("invalid");
    }
    return finish(digits);
  }

  root.UniformFormat = Object.freeze({
    locale,
    number,
    currency,
    percent,
    compact,
    markerPrice,
    empty,
    put,
    parseTimestamp,
    dateTime: (input, options) => stamp(input, ["date", "time"], options),
    date,
    time: (input, options) => stamp(input, ["time"], options),
    machine,
    raw,
    parseNumber,
  });
})(globalThis);
