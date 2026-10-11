// Honest SVG charts: layout() is pure, render() gives markup, draw() writes the DOM.
(function (root) {
  // Words: the strings option, else UniformStrings (strings.js), else English.
  const EN = {
    "chart.low": "Low",
    "chart.high": "High",
    "chart.none": "No data",
    "chart.title": "Chart data",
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
  function layout(o) {
    const { type = "bar", labels: L = [], series: R = [], locale = "en" } = o,
      s = words(locale, o.strings),
      stack = type == "stacked",
      line = type == "line",
      spark = line && o.spark,
      B = line ? "u-sparkline" : "u-bar-chart",
      fmt = new Intl.NumberFormat(locale, o.format).format,
      N = L.length;
    for (const r of R)
      if (r.values.length != N || r.values.some((v) => !Number.isFinite(v) || (!line && v < 0)))
        throw new RangeError("Invalid chart data");
    const [W, H, x0, x1, y0, y1] = spark ? [240, 56, 20, 220, 22, 46] : [320, 180, 8, 312, 18, 156],
      all = R.flatMap((r) => r.values),
      max = Math.max(...(stack ? L.map((_, i) => R.reduce((a, r) => a + r.values[i], 0)) : all)),
      min = Math.min(...all),
      lo = spark && all.length ? min : Math.min(0, min);
    let hi = spark && all.length ? max : Math.max(0, max);
    if (!(hi > lo)) hi = lo + 1;
    const k = (y1 - y0) / (hi - lo),
      Y = (v) => f(y1 - (v - lo) * k),
      cw = (x1 - x0) / N,
      X = (i) => (line ? x0 + (i * (x1 - x0)) / (N - 1 || 1) : x0 + (i + 0.5) * cw),
      kids = [],
      A = [],
      add = (...a) => kids.push(a),
      t = (c, x, y, v) => add("text", { class: `${B}__${c}`, x: f(x), y: f(y) }, v),
      m = (tag, r, j, i, a) =>
        add(tag, {
          class: `${B}__${line ? "point" : "bar"}`,
          "data-u-series": j + 1,
          "data-u-value": r.values[i],
          "data-u-label": `${r.label}: ${L[i]}`,
          ...a,
        });
    if (!N || !R.length) t("label", W / 2, H / 2, s("none"));
    if (!spark) add("path", { class: `${B}__axis`, d: `M${x0} ${Y(0)}H${x1}` });
    L.forEach((l, i) => !spark && i % Math.ceil(N / 6) == 0 && t("label", X(i), y1 + 16, l));
    R.forEach((r, j) => {
      if (line) {
        add("path", {
          class: `${B}__line`,
          "data-u-series": j + 1,
          d: r.values.map((v, i) => `${i ? "L" : "M"}${f(X(i))} ${Y(v)}`).join(""),
        });
        const K = new Set([0, N - 1, r.values.indexOf(min), r.values.indexOf(max)]);
        for (const i of spark ? K : r.values.keys()) {
          const v = r.values[i];
          m("circle", r, j, i, { cx: f(X(i)), cy: Y(v), r: 3 });
          if (K.has(i))
            t(
              "value",
              X(i),
              Y(v) - 8,
              (v == max ? s("high") + " " : v == min ? s("low") + " " : "") + fmt(v),
            );
        }
      } else
        r.values.forEach((v, i) => {
          const w = (cw * 0.7) / (stack ? 1 : R.length),
            x = x0 + i * cw + cw * 0.15 + (stack ? 0 : j * w),
            top = stack ? (A[i] = (A[i] || 0) + v) : v;
          m("rect", r, j, i, { x: f(x), y: Y(top), width: f(w), height: f(v * k) });
          if (!stack || j == R.length - 1) t("value", x + w / 2, Y(top) - 4, fmt(top));
        });
    });
    const desc = L.map((l, i) => `${l} ${R.map((r) => r.label + " " + fmt(r.values[i])).join(", ")}`).join(
      "; ",
    );
    return {
      nodes: [
        [
          "svg",
          {
            class: B + (line && !spark ? ` ${B}--plot` : stack ? ` ${B}--stacked` : ""),
            viewBox: `0 0 ${W} ${H}`,
            role: "img",
            "aria-label": `${o.title ?? s("title")}: ${desc || s("none")}`,
            "data-u-domain": `${f(lo)} ${f(hi)}`,
            "data-u-range": `${y0} ${y1}`,
            ...(stack && { "data-u-stack": "" }),
          },
          ...kids,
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
      ],
    };
  }
  root.UniformCharts = Object.freeze({
    layout,
    render: (o) => layout(o).nodes.map(ser).join(""),
    draw(el, o) {
      const d = layout({ locale: el.closest("[lang]")?.lang || "en", ...o });
      el.replaceChildren(...d.nodes.map((x) => dom(x)));
      return d;
    },
  });
})(globalThis);
