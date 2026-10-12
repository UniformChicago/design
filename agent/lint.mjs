// Deliberately bounded static checks, not an HTML parser or accessibility certification.
// Start and end tags in document order, as [match, closing, name, attributes, selfClosing] with an index. Each
// tag runs from its "<" to the next ">", so one pass finds them all in linear time; a pattern with a lazy
// attribute run restarts its scan at every "<" and is quadratic on input such as "<a <a <a".
const TAG_NAME = /(\/?)([a-zA-Z][\w-]*)/y;
function* tags(source) {
  let end = -1;
  for (let at = source.indexOf("<"); at >= 0; at = source.indexOf("<", at + 1)) {
    if (end < at) end = source.indexOf(">", at);
    if (end < 0) return;
    TAG_NAME.lastIndex = at + 1;
    const name = TAG_NAME.exec(source);
    if (!name) continue;
    const rest = source.slice(TAG_NAME.lastIndex, end);
    const selfClosing = rest.endsWith("/") ? "/" : "";
    const match = [
      source.slice(at, end + 1),
      name[1],
      name[2],
      selfClosing ? rest.slice(0, -1) : rest,
      selfClosing,
    ];
    match.index = at;
    yield match;
    at = end;
  }
}
export function lintDesign(source, catalog) {
  if (typeof source !== "string") throw new TypeError("source must be a string");
  const findings = [];
  const add = (index, rule, message) =>
    findings.push({ line: source.slice(0, index).split("\n").length, rule, message });
  for (const m of source.matchAll(/var\(\s*(--u-[\w-]+)/g))
    if (catalog.customProperties && !catalog.customProperties.includes(m[1]))
      add(
        m.index,
        "unknown-token",
        `Unknown ${m[1]}. Read get_tokens and the catalog customProperties list before using a token.`,
      );
  for (const m of source.matchAll(/class\s*=\s*["']([^"']*)["']/g))
    for (const cls of m[1].split(/\s+/))
      if (cls.startsWith("u-") && !catalog.classes.includes(cls))
        add(
          m.index,
          "unknown-class",
          `Unknown ${cls}. Query the catalog for supported classes; do not invent u-* names.`,
        );
  for (const m of source.matchAll(/\bstyle\s*=\s*["']/g))
    add(
      m.index,
      "inline-style",
      "Move styles to an external stylesheet using semantic --u-* tokens (strict CSP).",
    );
  for (const m of source.matchAll(/#[\da-fA-F]{3,8}\b/g)) {
    const length = m[0].length - 1;
    if (
      [3, 4, 6, 8].includes(length) &&
      /(?:color|background|border|fill|stroke)\s*:[^;\n]*$/i.test(
        source.slice(Math.max(0, m.index - 100), m.index),
      )
    )
      add(m.index, "raw-color", "Use a semantic --u-* color token instead of a literal color.");
  }
  for (const m of source.matchAll(/<button\b([^>]*)>/gi)) {
    if (!/\btype\s*=/.test(m[1]))
      add(
        m.index,
        "button-type",
        "Set type=button or type=submit explicitly to avoid accidental form submission.",
      );
  }
  for (const m of source.matchAll(/<(?:input|select|textarea)\b([^>]*)>/gi)) {
    if (/\btype\s*=\s*["'](?:hidden|submit|button)["']/.test(m[1])) continue;
    const id = /\bid\s*=\s*["']([^"']+)["']/.exec(m[1])?.[1];
    const labeled =
      /\baria-label(?:ledby)?\s*=/.test(m[1]) ||
      (id && source.includes(`for="${id}"`)) ||
      /<label\b[^>]*>[^<]*$/.test(source.slice(0, m.index));
    if (!labeled)
      add(
        m.index,
        "field-label",
        "Associate a visible label using for/id (or supply an accessible name when appropriate).",
      );
  }
  // Glass material: read-only tint, valid materials, never nested, never on content containers.
  const reserved = catalog.reserved || {};
  for (const prefix of reserved.readOnlyProperties || [])
    for (const m of source.matchAll(new RegExp(`(${prefix}[\\w-]*)\\s*:`, "g")))
      add(
        m.index,
        "read-only-token",
        `${m[1]} is computed for contrast; set --u-glass-blur or a theme instead.`,
      );
  for (const [attribute, values] of Object.entries(reserved.attributes || {}))
    for (const m of source.matchAll(new RegExp(`${attribute}\\s*=\\s*["']([^"']*)["']`, "g")))
      if (!values.includes(m[1]))
        add(m.index, "unknown-value", `${attribute}="${m[1]}" is not one of ${values.join(", ")}.`);
  const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
  const stack = [];
  for (const m of tags(source)) {
    const [, closing, name, attributes, selfClosing] = m;
    const tag = name.toLowerCase();
    if (closing) {
      const at = stack.map((item) => item.tag).lastIndexOf(tag);
      if (at >= 0) stack.length = at;
      continue;
    }
    const classes = (/\bclass\s*=\s*["']([^"']*)["']/.exec(attributes)?.[1] || "").split(/\s+/);
    const glass = classes.includes("u-glass");
    if (glass && stack.some((item) => item.glass))
      add(m.index, "glass-nested", "Glass never sits on glass; make the inner surface solid.");
    if (glass && (/^(?:ul|ol|dl|table|form)$/.test(tag) || classes.includes("u-map-marker")))
      add(
        m.index,
        "glass-placement",
        "Glass is for floating chrome (bars, search, chips, map controls); lists, tables, forms and map pins stay solid.",
      );
    if (!VOID.test(tag) && !selfClosing) stack.push({ tag, glass });
  }
  // Chart honesty, for every svg that declares data-u-domain="min max" (values) and data-u-range="top bottom"
  // (the plot's y span, in the units of its viewBox). Checked, and nothing more:
  //   - every rect and circle carries a numeric data-u-value inside the declared domain;
  //   - a bar is as tall as its value, starts at zero and ends where its value puts it; a stacked bar sits on
  //     the sum of the segments below it in the same column;
  //   - a point is drawn at the y its value gives;
  //   - every vertex of a line path lies inside the plot, and each point sits on a vertex of its own line;
  //   - each value text carries data-u-states (the raw number it states), sits over a mark that has that value
  //     (a stack's total over its column), and its digits read as that number to within one unit of its last
  //     digit (a compact suffix such as K or M is accepted).
  // It does not check axis labels, colors, legends or the text alternative.
  const attr = (text, name) => new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`).exec(text)?.[1];
  const numbers = (text) => (text || "").split(/\s+/).map(Number);
  // Elements of an svg, matched by nesting so a plot svg inside a chart svg stays inside it.
  const svgs = [];
  const open = [];
  for (const tag of source.matchAll(/<(\/?)svg\b([^>]*)>/gi)) {
    if (!tag[1]) open.push({ index: tag.index, from: tag.index + tag[0].length, attrs: tag[2] });
    else if (open.length) {
      const item = open.pop();
      svgs.push({ ...item, body: source.slice(item.from, tag.index) });
    }
  }
  const MARK = /<(rect|circle)\b([^>]*)>/gi;
  const inside = (outer) =>
    svgs.some((svg) => svg !== outer && svg.index < outer.index && outer.index < svg.from + svg.body.length);
  for (const chart of svgs) {
    if (inside(chart)) continue;
    const declared = attr(chart.attrs, "data-u-domain");
    const marks = [...chart.body.matchAll(MARK)];
    const at = (item) => chart.from + item.index;
    if (declared === undefined) {
      if (marks.some((mark) => /\bdata-u-value\s*=/.test(mark[2])))
        add(
          chart.index,
          "chart-scale",
          'Declare data-u-domain="min max" and data-u-range="top bottom" so drawn marks can be checked against their values.',
        );
      continue;
    }
    const [lo, hi] = numbers(declared);
    const [top, bottom] = numbers(attr(chart.attrs, "data-u-range"));
    if (![lo, hi, top, bottom].every(Number.isFinite) || !(hi > lo) || !(bottom > top)) {
      add(
        chart.index,
        "chart-scale",
        'Declare data-u-domain="min max" and data-u-range="top bottom" so drawn marks can be checked against their values.',
      );
      continue;
    }
    const unit = (bottom - top) / (hi - lo);
    const stacked = /\bdata-u-stack\b/.test(chart.attrs);
    const close = (a, b, tolerance = 0.5) => Math.abs(a - b) <= tolerance;
    const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    const checked = [];
    const flagged = new Set(); // a mark already reported is not reported again for the same fault
    // Pass 1: each mark on its own scale.
    for (const mark of marks) {
      const kind = mark[1].toLowerCase();
      const label = attr(mark[2], "data-u-label") || kind;
      const num = (name) => Number(attr(mark[2], name));
      const fail = (message) => {
        flagged.add(mark);
        add(at(mark), "chart-honesty", message);
      };
      if (attr(mark[2], "data-u-value") === undefined) {
        fail(`${label}: every rect and circle in a chart carries data-u-value.`);
        continue;
      }
      const value = num("data-u-value");
      if (!Number.isFinite(value)) {
        fail(`${label}: data-u-value must be a number.`);
        continue;
      }
      if (value < lo - 1e-9 || value > hi + 1e-9)
        fail(`${label}: ${value} is outside the declared domain ${lo} to ${hi}.`);
      const entry = {
        kind,
        mark,
        label,
        value,
        series: num("data-u-series"),
        x: num(kind === "circle" ? "cx" : "x"),
      };
      checked.push(entry);
      if (kind === "circle") {
        const expected = bottom - (value - lo) * unit;
        if (!close(num("cy"), expected))
          fail(
            `${label}: point is drawn at y=${num("cy")} but ${value} is at y=${+expected.toFixed(2)} on this scale.`,
          );
        entry.center = num("cx");
        entry.y = num("cy");
        continue;
      }
      if (lo !== 0) fail(`${label}: bars start at zero; the declared domain starts at ${lo}.`);
      const height = num("height");
      if (!close(height, Math.abs(value) * unit))
        fail(
          `${label}: bar is drawn ${height} tall but ${value} is ${+(Math.abs(value) * unit).toFixed(2)} tall on this scale.`,
        );
      entry.center = num("x") + num("width") / 2;
    }
    // Pass 2: where each bar ends. A stacked bar ends on the running sum of its column.
    const below = new Map();
    for (const entry of checked.filter((item) => item.kind === "rect").sort((a, b) => a.series - b.series)) {
      const column = String(entry.x);
      const sum = (below.get(column) || 0) + entry.value;
      below.set(column, sum);
      entry.total = sum;
      const y = bottom - (0 - lo) * unit - (stacked ? sum : entry.value) * unit;
      if (!close(Number(attr(entry.mark[2], "y")), y))
        add(
          at(entry.mark),
          "chart-honesty",
          `${entry.label}: bar ${stacked ? "stands on the sum of the segments below it, so its top" : "top"} should be at y=${+y.toFixed(2)} but is at y=${Number(attr(entry.mark[2], "y"))}.`,
        );
      if (stacked && sum > hi + 1e-9)
        add(
          at(entry.mark),
          "chart-honesty",
          `${entry.label}: the stack reaches ${sum}, outside the declared domain.`,
        );
    }
    // Lines: every vertex inside the plot, every point on a vertex of its own line.
    for (const path of chart.body.matchAll(
      /<path\b([^>]*\bclass\s*=\s*["'][^"']*__line\b[^"']*["'][^>]*)>/gi,
    )) {
      const vertices = [...(attr(path[1], "d") || "").matchAll(/[ML]\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/g)].map(
        (v) => [Number(v[1]), Number(v[2])],
      );
      const fail = (message) => add(at(path), "chart-honesty", message);
      if (!vertices.length || vertices.some((v) => !v.every(Number.isFinite))) {
        fail("A line path needs numeric vertices.");
        continue;
      }
      for (const [x, y] of vertices)
        if (y < top - 0.5 || y > bottom + 0.5)
          fail(
            `A line vertex at (${x}, ${y}) is outside the plot; its value is outside the declared domain ${lo} to ${hi}.`,
          );
      const series = Number(attr(path[1], "data-u-series"));
      for (const point of checked.filter(
        (item) => item.kind === "circle" && item.series === series && !flagged.has(item.mark),
      ))
        if (!vertices.some(([x, y]) => close(x, point.center) && close(y, point.y)))
          add(at(point.mark), "chart-honesty", `${point.label}: the point is not on a vertex of its line.`);
    }
    // Value texts: the number stated, the mark under it, the digits shown.
    const width =
      numbers(attr(chart.body.match(/<svg\b[^>]*>/i)?.[0] || chart.attrs, "viewBox"))[2] ||
      numbers(attr(chart.attrs, "viewBox"))[2];
    for (const text of chart.body.matchAll(
      /<text\b([^>]*\bclass\s*=\s*["'][^"']*__value\b[^"']*["'][^>]*)>([^<]*)<\/text>/gi,
    )) {
      const fail = (message) => add(at(text), "chart-honesty", message);
      const shown = text[2].trim();
      const states = attr(text[1], "data-u-states");
      if (states === undefined || !Number.isFinite(Number(states))) {
        fail(`"${shown}": a value text carries data-u-states, the number it states.`);
        continue;
      }
      const stated = Number(states);
      const x = attr(text[1], "x") || "";
      const position = x.endsWith("%") ? (parseFloat(x) / 100) * width : parseFloat(x);
      const here = checked.filter(
        (item) => Number.isFinite(item.center) && close(item.center, position, 0.1),
      );
      if (!here.length) {
        fail(`"${shown}": no mark sits under this value text.`);
        continue;
      }
      const options = stacked
        ? [Math.max(...here.map((item) => item.total ?? item.value))]
        : here.map((item) => item.value);
      if (!options.some((value) => same(value, stated)))
        fail(`"${shown}" states ${stated} but the mark under it is ${options.join(" or ")}.`);
      else if (!readsAs(shown, stated))
        fail(
          `"${shown}" does not read as ${stated}; a label may differ from its value by less than one unit of its last digit.`,
        );
    }
  }
  // Icons: aria-hidden removes the icon from the accessibility tree, so a label on the same svg is never read.
  for (const m of source.matchAll(/<svg\b([^>]*)>/gi))
    if (
      /\bclass\s*=\s*["'][^"']*\bu-icon\b/.test(m[1]) &&
      /\baria-hidden\s*=\s*["']true["']/.test(m[1]) &&
      /\b(?:role\s*=\s*["']img["']|aria-label(?:ledby)?\s*=)/.test(m[1])
    )
      add(
        m.index,
        "icon-hidden-label",
        'An icon with aria-hidden="true" cannot also be labeled: drop aria-hidden to name it, or drop role and aria-label to hide it.',
      );
  // Icons: a glyph whose meaning is not obvious (catalog.icons.abstract) needs a label: role="img" with a
  // name, or words beside it in the same element.
  const abstract = new Set(catalog.icons?.abstract || []);
  if (abstract.size)
    for (const m of source.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg\s*>/gi)) {
      const id = /<use\b[^>]*\bhref\s*=\s*["'][^"']*#u-icon-([\w-]+?)(?:-(?:16|20))?["']/i.exec(m[2])?.[1];
      const name = id && (abstract.has(id) ? id : abstract.has(id.replace(/-(16|20)$/, "")) ? id : null);
      if (!name || !/\bclass\s*=\s*["'][^"']*\bu-icon\b/.test(m[1])) continue;
      const own =
        (/\brole\s*=\s*["']img["']/.test(m[1]) &&
          (/\baria-label(?:ledby)?\s*=\s*["'][^"']+["']/.test(m[1]) || /<title\b[^>]*>[^<]+</i.test(m[2]))) ||
        false;
      const end = m.index + m[0].length;
      const words = (text) => text.replace(/<[^>]*>/g, "").trim().length > 0;
      const after = source.slice(end, end + 200).split(/<\/(?!svg)/i)[0];
      const before = source.slice(Math.max(0, m.index - 200), m.index);
      const beforeText = before.slice(before.lastIndexOf(">", before.length) + 1);
      const parent =
        /<(?:button|a)\b[^>]*\baria-label\s*=\s*["'][^"']+["'][^>]*>(?:(?!<\/(?:button|a)>)[\s\S])*$/i.test(
          source.slice(Math.max(0, m.index - 400), m.index),
        );
      if (!own && !words(after) && !words(beforeText) && !parent)
        add(
          m.index,
          "abstract-icon-label",
          `${name} is an abstract icon: give it role="img" with an aria-label, or put words beside it.`,
        );
    }
  return findings;
}

// Digits in every numbering system Intl formats with, as ASCII digit values.
const DIGITS = new Map();
for (const system of [
  "latn",
  "arab",
  "arabext",
  "beng",
  "deva",
  "fullwide",
  "gujr",
  "guru",
  "khmr",
  "knda",
  "laoo",
  "limb",
  "mlym",
  "mong",
  "mymr",
  "orya",
  "tamldec",
  "telu",
  "thai",
  "tibt",
]) {
  const format = new Intl.NumberFormat(`en-u-nu-${system}`, { useGrouping: false });
  for (let digit = 0; digit < 10; digit++) DIGITS.set(format.format(digit), digit);
}
// Compact notation moves the decimal point by these: K, M, B, T, and the 10,000s and lakh/crore of some locales.
const SCALES = [1, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e12];
// Does the label read as the value, in any one locale's way of writing numbers? Within one unit of its last
// digit (rounding or truncation), and a magnitude suffix only when the text has one.
function readsAs(text, value) {
  // A percent label shows a fraction times 100 (and a per-mille label times 1000).
  value *= /[%٪]/.test(text) ? 100 : text.includes("‰") ? 1000 : 1;
  const ascii = [...text].map((char) => (DIGITS.has(char) ? String(DIGITS.get(char)) : char)).join("");
  const run = /[0-9][0-9.,   '’٫٬]*[0-9]|[0-9]/.exec(ascii);
  if (!run) return false;
  const negative = /[-−]\s*$/.test(ascii.slice(0, run.index));
  const suffix = ascii.slice(run.index + run[0].length).trim() !== "";
  const body = run[0]
    .replace(/[   '’]/g, "")
    .replace("٫", ".")
    .replace("٬", ",");
  const marks = [...body].filter((char) => char === "." || char === ",");
  const readings = [];
  const last = Math.max(body.lastIndexOf("."), body.lastIndexOf(","));
  const decimal = (index) => ({
    digits: body.slice(index + 1).length,
    number: Number(body.slice(0, index).replace(/[.,]/g, "") + "." + body.slice(index + 1)),
  });
  if (!marks.length) readings.push({ digits: 0, number: Number(body) });
  else if (new Set(marks).size === 2 || (marks.length === 1 && !/^\d{1,3}[.,]\d{3}$/.test(body)))
    readings.push(decimal(last));
  else {
    readings.push({ digits: 0, number: Number(body.replace(/[.,]/g, "")) });
    if (marks.length === 1) readings.push(decimal(last));
  }
  return readings.some(({ digits, number }) =>
    (suffix ? SCALES : [1]).some(
      (scale) => Math.abs((negative ? -number : number) * scale - value) < scale * 10 ** -digits * (1 + 1e-9),
    ),
  );
}
