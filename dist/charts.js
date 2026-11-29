// Honest SVG charts: layout() is pure, render() gives markup, draw() writes the DOM. A value of null is unknown:
// a line breaks (no vertex), a bar is not drawn, and a dash labeled "Unknown" stands where the mark would be.
// A stacked chart refuses null, since its total would be a made-up number.
(function (root) {
  // Words: the strings option, else UniformStrings (strings.js), else English.
  const EN = {
    "chart.low": "Low",
    "chart.high": "High",
    "chart.none": "No data",
    "chart.unknown": "Unknown",
    "chart.title": "Chart data",
    "chart.table": "Data table",
    "chart.category": "Category",
    "chart.other": "Other",
  };
  root.UniformStrings?.define(EN);
  const words = (locale, own = {}) => {
    const t = root.UniformStrings?.translator(undefined, { locale, defaults: EN });
    return (k) => own[k] ?? own[`chart.${k}`] ?? (t ? t(`chart.${k}`) : EN[`chart.${k}`]);
  };
  const f = (v) => +v.toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
  const ser = (d) =>
    typeof d == "string"
      ? esc(d)
      : `<${d[0]}${Object.entries(d[1])
          .map(([k, v]) => ` ${k}="${esc(v)}"`)
          .join("")}>${d.slice(2).map(ser).join("")}</${d[0]}>`;
  const dom = (d, ns = "http://www.w3.org/1999/xhtml") => {
    if (typeof d == "string") return new Text(d);
    if (d[0] == "svg") ns = "http://www.w3.org/2000/svg";
    const e = document.createElementNS(ns, d[0]);
    for (const k in d[1]) e.setAttribute(k, d[1][k]);
    e.append(...d.slice(2).map((c) => dom(c, ns)));
    return e;
  };
  // Evenly spread order of n positions: both ends first, then midpoints, so thinning keeps an even spacing.
  const rank = (n) => {
    const o = n > 1 ? [0, n - 1] : n ? [0] : [],
      q = [[0, n - 1]];
    for (let e; (e = q.shift());)
      if (e[1] - e[0] > 1) {
        const m = (e[0] + e[1]) >> 1;
        o.push(m);
        q.push([e[0], m], [m, e[1]]);
      }
    return o.reduce((r, i, k) => ((r[i] = k), r), []);
  };
  // A table in a named, keyboard-reachable scroll region. A row's first cell is its row header; a number or
  // text after it is a cell, a node is used as it is.
  const grid = (cls, label, head, rows) => [
    "div",
    { class: `u-table ${cls}`.trim(), role: "region", tabindex: "0", "aria-label": label },
    [
      "table",
      {},
      ["caption", { class: "u-sr" }, label],
      [
        "thead",
        {},
        [
          "tr",
          {},
          ...head.map((h, i) => ["th", { scope: "col", ...(i && !cls && { class: "u-table__num" }) }, h]),
        ],
      ],
      [
        "tbody",
        {},
        ...rows.map((r) => [
          "tr",
          {},
          ...r.map((c, i) =>
            typeof c == "object"
              ? c
              : [i ? "td" : "th", i ? (cls ? {} : { class: "u-table__num" }) : { scope: "row" }, c],
          ),
        ]),
      ],
    ],
  ];
  function layout(o) {
    const { type = "bar", labels: L = [], series: input = [], locale = "en", format: F = {} } = o,
      s = words(locale, o.strings),
      stack = type == "stacked",
      line = type == "line",
      spark = line && o.spark,
      B = line ? "u-sparkline" : "u-bar-chart",
      fmt = new Intl.NumberFormat(locale, { ...F, roundingMode: "trunc" }).format,
      N = L.length;
    if (
      input.some(
        (r) =>
          r.values.length != N ||
          r.values.some((v) => (v === null ? stack : !Number.isFinite(v) || (!line && v < 0))),
      )
    )
      throw new RangeError("Invalid chart data");
    // Keep eight named series; the remainder is one explicit neutral series, never a reused color.
    const R =
      input.length <= 8
        ? input
        : [
            ...input.slice(0, 8),
            {
              label: s("other"),
              values: L.map((_, i) =>
                input.slice(8).some((r) => r.values[i] === null)
                  ? null
                  : input.slice(8).reduce((total, r) => total + r.values[i], 0),
              ),
            },
          ];
    if (R.some((r) => r.values.some((v) => v !== null && !Number.isFinite(v))))
      throw new RangeError("Invalid chart data");
    const [W, H, x0, x1, y0, y1] = spark ? [240, 56, 20, 220, 22, 46] : [320, 180, 8, 312, 18, 156],
      all = R.flatMap((r) => r.values).filter((v) => v !== null),
      none = !all.length,
      max = Math.max(...(stack ? L.map((_, i) => R.reduce((a, r) => a + r.values[i], 0)) : all)),
      min = Math.min(...all),
      lo = spark && !none ? min : Math.min(0, min);
    let hi = spark && !none ? max : Math.max(0, max);
    if (!(hi > lo)) hi = lo + 1;
    const k = (y1 - y0) / (hi - lo),
      Y = (v) => f(y1 - (v - lo) * k),
      cw = (x1 - x0) / N,
      X = (i) => (line ? x0 + (i * (x1 - x0)) / (N - 1 || 1) : x0 + (i + 0.5) * cw),
      kids = [],
      T = [],
      A = [],
      E = [],
      unknown =
        o.strings?.unknown ??
        o.strings?.["chart.unknown"] ??
        root.UniformFormat?.empty("unknown", { locale }).text ??
        s("unknown"),
      cr = rank(N),
      br = rank(N * (stack ? 1 : R.length)),
      add = (...a) => kids.push(a),
      t = (c, x, y, v, raw, p, a, ...rest) => {
        const n = [
          "text",
          {
            class: `${B}__${c}`,
            x: f((x / W) * 100) + "%",
            y: f((y / H) * 100) + "%",
            ...(raw != null && { "data-u-states": raw }),
            ...a,
          },
          v,
          ...rest,
        ];
        T.push(n);
        // Width in rem of the text, and its offset from y (the stylesheet's translateY).
        E.push({
          n,
          x,
          y,
          p,
          w: String(v).length * 0.54 + 0.5,
          o: c == "label" ? 1.1 : line ? -0.55 : -0.27,
        });
      },
      // The dash where an unknown value would be drawn; its title and the aria-label say Unknown.
      gap = (r, j, x, y, p) =>
        t("value", x, y, "\u2014", "unknown", p, { "data-u-series": j + 1 }, ["title", {}, unknown]),
      m = (tag, r, j, i, a) =>
        add(tag, {
          class: `${B}__${line ? "point" : "bar"}`,
          "data-u-series": j + 1,
          "data-u-value": r.values[i],
          "data-u-label": `${r.label}: ${L[i]}`,
          ...a,
        });
    if (none) t("label", W / 2, H / 2, s("none"), null, 0);
    else {
      if (!spark) add("path", { class: `${B}__axis`, d: `M${x0} ${Y(0)}H${x1}` });
      L.forEach((l, i) => !spark && t("label", X(i), y1, l, null, cr[i]));
      R.forEach((r, j) => {
        if (line) {
          add("path", {
            class: `${B}__line`,
            "data-u-series": j + 1,
            d: r.values
              .map((v, i) =>
                v === null ? "" : `${i && r.values[i - 1] !== null ? "L" : "M"}${f(X(i))} ${Y(v)}`,
              )
              .join(""),
          });
          const known = r.values.filter((v) => v !== null),
            [a, z] = [Math.min(...known), Math.max(...known)],
            K = new Set([0, N - 1, r.values.indexOf(a), r.values.indexOf(z)]);
          for (const i of spark ? K : r.values.keys()) {
            const v = r.values[i];
            if (v == null) {
              if (!spark && v === null) gap(r, j, X(i), Y(lo), 100 + j * 10 + 4);
              continue;
            }
            m("circle", r, j, i, { cx: f(X(i)), cy: Y(v), r: 3 });
            if (K.has(i))
              t(
                "value",
                X(i),
                Y(v),
                (v == z ? s("high") + " " : v == a ? s("low") + " " : "") + fmt(v),
                v,
                100 + j * 10 + (v == z ? 0 : i == N - 1 ? 1 : i == 0 ? 2 : 3),
              );
          }
        } else
          r.values.forEach((v, i) => {
            const w = (cw * 0.7) / (stack ? 1 : R.length),
              x = x0 + i * cw + cw * 0.15 + (stack ? 0 : j * w);
            if (v === null) return gap(r, j, x + w / 2, Y(0), 100 + br[i * R.length + j]);
            const top = stack ? (A[i] = (A[i] || 0) + v) : v;
            m("rect", r, j, i, { x: f(x), y: Y(top), width: f(w), height: f(v * k) });
            if (!stack || j == R.length - 1)
              t(
                "value",
                x + w / 2,
                Y(top),
                fmt(top),
                top,
                100 + br[stack ? i : i * R.length + j] - (top == max) * 99,
              );
          });
      });
    }
    // A text that would touch a more important one at a narrow width is hidden by the stylesheet below the
    // container width (in rem, data-u-min) where they would meet; the aria-label still states every value.
    const P = E.sort((a, b) => a.p - b.p);
    P.forEach((b, k) => {
      let need = 0;
      for (const a of P.slice(0, k)) {
        const dx = Math.abs(a.x - b.x),
          dy = b.y - a.y,
          d = b.o - a.o;
        let lo = 0,
          hi = dx ? (a.w + b.w) / 2 / dx : Infinity;
        if (dy) {
          const u = (-1.1 - d) / dy,
            v = (1.1 - d) / dy;
          lo = Math.max(lo, Math.min(u, v));
          hi = Math.min(hi, Math.max(u, v));
        } else if (Math.abs(d) >= 1.1) hi = 0;
        if (lo < hi) need = Math.max(need, hi * W);
      }
      if (need > 10) b.n[1]["data-u-min"] = need > 48 ? 99 : Math.ceil(need / 4) * 4;
    });
    const title = o.title ?? s("title"),
      show = (v) => (v === null ? unknown : fmt(v)),
      desc = L.map((l, i) => `${l} ${R.map((r) => r.label + " " + show(r.values[i])).join(", ")}`).join("; ");
    return {
      nodes: [
        [
          "svg",
          {
            class: B + (line && !spark ? ` ${B}--plot` : stack ? ` ${B}--stacked` : ""),
            role: "img",
            "aria-label": `${title}: ${desc || s("none")}`,
            "data-u-domain": `${f(lo)} ${f(hi)}`,
            "data-u-range": `${y0} ${y1}`,
            ...(stack && { "data-u-stack": "" }),
          },
          ["svg", { viewBox: `0 0 ${W} ${H}` }, ...kids],
          ...T,
        ],
        ...(R.length > 1
          ? [
              [
                "ul",
                { class: "u-legend" },
                ...R.map((r, j) => [
                  "li",
                  {},
                  ["span", { class: "u-legend__swatch", "data-u-series": j + 1 }],
                  r.label,
                ]),
              ],
            ]
          : []),
        ...(o.table && !none
          ? [
              [
                "details",
                { class: "u-chart__data" },
                ["summary", {}, s("table")],
                grid(
                  "",
                  title,
                  [s("category"), ...R.map((r) => r.label)],
                  L.map((l, i) => [l, ...R.map((r) => show(r.values[i]))]),
                ),
              ],
            ]
          : []),
      ],
    };
  }
  const put = (make) => (o) => make(o).nodes.map(ser).join("");
  const into = (make) => (el, o) => {
    const d = make({ locale: el.closest("[lang]")?.lang || "en", ...o });
    el.replaceChildren(...d.nodes.map((x) => dom(x)));
    return d;
  };
  root.UniformCharts = Object.freeze({
    layout,
    render: put(layout),
    draw: into(layout),
  });
})(globalThis);
