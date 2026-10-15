// Comparison matrix: records side by side, one row per attribute, every row on one scale from zero. layout()
// is pure, render() gives static markup (so a build step can write it and no script runs on the page), and
// draw() writes the DOM. The best value is named in words, never by color alone.
(function (root) {
  const EN = {
    "matrix.title": "Comparison",
    "matrix.none": "No data",
    "matrix.attribute": "Attribute",
    "matrix.best": "Best",
    "matrix.lower": "lower is better",
    "matrix.higher": "higher is better",
  };
  root.UniformStrings?.define(EN);
  const words = (locale, own = {}) => {
    const t = root.UniformStrings?.translator(undefined, { locale, defaults: EN });
    return (k) => own[k] ?? own[`matrix.${k}`] ?? (t ? t(`matrix.${k}`) : EN[`matrix.${k}`]);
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
  const span = (c, ...k) => ["span", { class: c }, ...k];
  function layout(o) {
    const { records: C = [], rows: M = [], locale = "en", format: F = {} } = o,
      s = words(locale, o.strings),
      label = o.title ?? s("title");
    if (
      C.length < 2 ||
      C.length > 4 ||
      M.some(
        (r) =>
          (r.better && r.better != "lower" && r.better != "higher") ||
          r.values.length != C.length ||
          r.values.some((v) => v != null && (!Number.isFinite(v) || v < 0 || v > (r.max ?? Infinity))),
      )
    )
      throw new RangeError("Invalid matrix data");
    const body = M.map((r) => {
      const fmt = new Intl.NumberFormat(locale, { ...F, ...r.format, roundingMode: "trunc" }).format,
        K = r.values.filter((v) => v != null),
        top = r.max ?? (Math.max(...K) || 1),
        mark = r.better && K.length > 1 && Math.min(...K) != Math.max(...K),
        pick = r.better == "lower" ? Math.min(...K) : Math.max(...K);
      return [
        "tr",
        {},
        [
          "th",
          { scope: "row", ...(r.better && { "data-u-better": r.better }) },
          r.label,
          ...(r.better ? [span("u-matrix__note", s(r.better))] : []),
        ],
        ...r.values.map((v) =>
          v == null
            ? [
                "td",
                { "data-u-state": "unknown" },
                ["span", { "aria-hidden": "true" }, "—"],
                span("u-sr", s("none")),
              ]
            : [
                "td",
                mark && v == pick ? { "data-u-best": "" } : {},
                ["span", { class: "u-matrix__value", "data-u-states": v }, fmt(v)],
                [
                  "svg",
                  {
                    class: "u-matrix__bar",
                    viewBox: "0 0 100 6",
                    preserveAspectRatio: "none",
                    "aria-hidden": "true",
                    "data-u-value": v,
                    "data-u-max": top,
                  },
                  ["rect", { class: "u-matrix__track", width: 100, height: 6 }],
                  ["rect", { class: "u-matrix__fill", width: f((100 * v) / top), height: 6 }],
                ],
                ...(mark && v == pick ? [span("u-matrix__best", s("best"))] : []),
              ],
        ),
      ];
    });
    return {
      nodes: [
        [
          "div",
          {
            class: "u-table u-matrix u-table--sticky-col u-table--sticky-head",
            role: "region",
            tabindex: "0",
            "aria-label": label,
          },
          [
            "table",
            {},
            ["caption", { class: "u-sr" }, label],
            ["thead", {}, ["tr", {}, ...[s("attribute"), ...C].map((h) => ["th", { scope: "col" }, h])]],
            ["tbody", {}, ...body],
          ],
        ],
      ],
    };
  }
  root.UniformMatrix = Object.freeze({
    layout,
    render: (o) => layout(o).nodes.map(ser).join(""),
    draw(el, o) {
      const d = layout({ locale: el.closest("[lang]")?.lang || "en", ...o });
      el.replaceChildren(...d.nodes.map((x) => dom(x)));
      return d;
    },
  });
})(globalThis);
