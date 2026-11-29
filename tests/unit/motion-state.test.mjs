import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse, walk, declarations, splitSelectors } from "../../build/css.mjs";

// Motion, state, shape and elevation: every duration, easing, shadow, radius and stacking value in the kit's
// stylesheets comes from a token, and the tokens obey the scales the docs promise.
const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), "utf8");
const base = JSON.parse(read("tokens/base.tokens.json"));
const registry = JSON.parse(read("tokens/registry.json"));
const SOURCES = [
  ...readdirSync(join(root, "components/src")).map((f) => `components/src/${f}`),
  "site/site.css",
  "site/shell.css",
  "gallery/gallery.css",
  "gallery/preview.css",
];

// Every declaration with its file, selector and the at-rules around it.
const all = [];
for (const file of SOURCES) {
  walk(parse(read(file)), (rule, context) => {
    if (rule.type !== "rule") return;
    for (const [property, value] of declarations(rule.body))
      all.push({ file, selector: rule.selector, property, value, context });
  });
}
const where = (d) => `${d.file}: ${d.selector} { ${d.property}: ${d.value} }`;
const tokenMs = (name) => {
  const token = base.motion[name.replace(/^--u-motion-/, "")];
  assert.ok(token, `${name} is not a motion token`);
  return token.$value.unit === "s" ? token.$value.value * 1000 : token.$value.value;
};
const usedTokens = (value) => [...value.matchAll(/var\(\s*(--u-[\w-]+)/g)].map((m) => m[1]);

test("every custom property the stylesheets read from the token scales is registered", () => {
  const css = new Set(Object.values(registry.roles).map((r) => r.css));
  const local = new Set(all.filter((d) => d.property.startsWith("--u-")).map((d) => d.property));
  for (const d of all)
    for (const name of usedTokens(d.value))
      if (/^--u-(motion|elevation|z|radius|corner|target|state)-/.test(name))
        assert.ok(css.has(name) || local.has(name), `${where(d)} reads ${name}, which no token defines`);
});

test("durations and easings in transitions and animations are motion tokens, never literals", () => {
  const bad = all.filter(
    (d) =>
      /^(transition|animation)(-duration|-timing-function|-delay)?$/.test(d.property) &&
      (/\d(ms|s)\b/.test(d.value.replace(/var\([^)]*\)/g, "")) ||
        /cubic-bezier|steps\(|\b(ease|ease-in|ease-out|ease-in-out|linear)\b/.test(
          d.value.replace(/var\([^)]*\)/g, ""),
        )),
  );
  assert.deepEqual(bad.map(where), []);
});

test("transitions animate transform and opacity, and color changes last 200ms or less", () => {
  const byRule = new Map();
  for (const d of all) {
    if (!/^transition(-property|-duration)?$/.test(d.property)) continue;
    const key = `${d.file}|${d.selector}|${d.context.map((c) => c.prelude).join("|")}`;
    byRule.set(key, { ...(byRule.get(key) || {}), [d.property]: d.value, at: where(d) });
  }
  let checked = 0;
  for (const r of byRule.values()) {
    const properties = (r["transition-property"] ?? r.transition ?? "")
      .split(",")
      .map((p) => p.trim().split(/\s+/)[0]);
    const durations = usedTokens(r["transition-duration"] ?? r.transition ?? "");
    for (const p of properties) {
      if (!p || p === "none") continue;
      assert.ok(
        ["transform", "opacity", "color", "background-color"].includes(p),
        `${r.at}: transitions ${p}`,
      );
      checked++;
      if (p === "color" || p === "background-color") {
        assert.ok(durations.length > 0, `${r.at}: a color transition names its duration token`);
        for (const name of durations)
          assert.ok(
            tokenMs(name) <= 200,
            `${r.at}: ${name} is ${tokenMs(name)}ms, over the 200ms color limit`,
          );
      }
    }
  }
  assert.ok(checked > 10, "the check saw the kit's transitions");
});

test("keyframes change only transform and opacity", () => {
  for (const file of SOURCES)
    walk(parse(read(file)), (rule) => {
      if (rule.type !== "raw" || rule.name !== "keyframes") return;
      for (const frame of parse(rule.body))
        for (const [property] of declarations(frame.body || ""))
          assert.ok(
            ["transform", "opacity"].includes(property),
            `${file}: @keyframes ${rule.prelude} ${property}`,
          );
    });
});

test("box-shadows with a blur are elevation tokens, and stacking uses the z tokens", () => {
  const shadows = all.filter((d) => d.property === "box-shadow" && d.value.trim() !== "none");
  for (const d of shadows) {
    const flat = d.value.replace(/var\([^)]*\)/g, "VAR").replace(/color-mix\([^)]*\)\)?/g, "MIX");
    // A ring or an inset indicator (offset 0, blur 0) is a border, not elevation.
    const layers = flat.split(/,(?![^(]*\))/).map((layer) => layer.trim());
    for (const layer of layers) {
      if (layer === "VAR" && /--u-elevation-/.test(d.value)) continue;
      assert.match(
        layer,
        /^(inset )?0 0 0 (\d+px|VAR) (VAR|MIX)$|^inset 0 0 0 \d+px VAR$|^inset \d+px 0 VAR$|^VAR$|^0 0 0 VAR VAR$|^inset 0 \d+px 0 rgb\(255 255 255 \/ VAR\)$/,
        `${where(d)} is not a token or a plain ring`,
      );
    }
  }
  for (const d of all.filter((x) => x.property === "z-index"))
    assert.match(d.value.trim(), /^var\(--u-z-[a-z]+\)$|^auto$/, where(d));
  for (const d of all.filter((x) => x.property === "filter" || x.property === "text-shadow"))
    assert.doesNotMatch(d.value, /rgba?\(/, where(d));
});

test("radii come from the scale (or are 0, 50% for the brand dot, or inherited)", () => {
  for (const d of all.filter((x) =>
    /^border(-(top|bottom)-(left|right)|-start-start|-start-end|-end-start|-end-end)?-radius$/.test(
      x.property,
    ),
  )) {
    if (d.file === "components/src/segmented.css" && d.selector === ".u-segmented__label") {
      assert.equal(d.value, "max(0px, calc(var(--u-corner-radius) - 2px))", where(d));
      continue;
    }
    if (/^calc\(var\(--u-radius-(xs|sm|md|lg)\) \* var\(--u-corner-scale\)\)$/.test(d.value)) continue;
    if (
      d.file === "gallery/gallery.css" &&
      [
        "var(--g-device-inner-radius)",
        "calc(var(--g-device-inner-radius) + var(--g-device-inset) + 2px)",
      ].includes(d.value)
    )
      continue;
    if (
      d.value === "var(--u-corner-radius)" ||
      d.value === "var(--u-corner-radius, calc(var(--u-radius-md) * var(--u-corner-scale)))" ||
      d.value === "var(--u-glass-radius, calc(var(--u-radius-lg) * var(--u-corner-scale)))"
    )
      continue;
    for (const part of d.value.split(/\s+/))
      assert.match(part, /^(var\(--u-radius-(xs|sm|md|lg|full)\)|0|inherit|50%|\/)$/, where(d));
  }
  // Resolved geometry remains grounded in the nominal scale; no component invents a multiplier.
  for (const d of all.filter((d) => d.property === "--u-corner-radius")) {
    if (d.file.startsWith("components/src/")) {
      const resolved = d.value.replace(
        /calc\(var\(--u-radius-(xs|sm|md|lg)\) \* var\(--u-corner-scale\)\)/g,
        "TOKEN",
      );
      assert.ok(
        resolved.split(/\s+/).every((part) => part === "TOKEN" || part === "0"),
        where(d),
      );
    }
  }
  const dots = all.filter((x) => /50%/.test(x.value) && /radius/.test(x.property));
  assert.deepEqual([...new Set(dots.map((d) => d.file))], ["components/src/dot.css"]);
});

test("shared components own their radius assignments and pages consume their variants", () => {
  const owners = [
    ["button", ".u-button", "md"],
    ["button", ".u-icon-button", "md"],
    ["tag", ".u-tag", "sm"],
    ["card", ".u-card", "md"],
    ["panel", ".u-panel", "lg"],
    ["dialog", ".u-dialog", "lg"],
    ["segmented", ".u-segmented__track", "md"],
  ];
  for (const [file, selector, radius] of owners) {
    const owned = all.find(
      (d) =>
        d.file === `components/src/${file}.css` &&
        d.property === "border-radius" &&
        splitSelectors(d.selector).some((s) => s.trim() === selector),
    );
    assert.equal(
      owned?.value,
      radius === "full" ? "var(--u-radius-full)" : "var(--u-corner-radius)",
      `${selector} owns ${radius}`,
    );
    if (radius !== "full") {
      const resolved = all.find(
        (d) =>
          d.file === `components/src/${file}.css` &&
          d.property === "--u-corner-radius" &&
          splitSelectors(d.selector).includes(selector),
      );
      assert.equal(
        resolved?.value,
        `calc(var(--u-radius-${radius}) * var(--u-corner-scale))`,
        `${selector} scales ${radius} exactly once`,
      );
    }
  }
  const trackValue = (property) =>
    all.find(
      (d) =>
        d.file === "components/src/segmented.css" &&
        d.selector === ".u-segmented__track" &&
        d.property === property,
    )?.value;
  assert.equal(
    parseFloat(trackValue("border")) + parseFloat(trackValue("padding")),
    base.radius.md.$value.value - base.radius.sm.$value.value,
    "segmented inset includes its border when matching inner and outer corners",
  );
  walk(parse(read("site/icons-page.css")), (rule) => {
    if (rule.type !== "rule" || !rule.selector.includes(".u-segmented")) return;
    assert.ok(
      !declarations(rule.body).some(([property]) => /radius$/.test(property)),
      `icons page must use the component variant: ${rule.selector}`,
    );
  });
  const icons = read("_site/icons/index.html");
  assert.match(icons, /class="u-segmented ip-source u-overflow"/);
});

test("the radius scale is concentric: an inner radius is the outer minus the inset", () => {
  const r = Object.fromEntries(
    Object.entries(base.radius)
      .filter(([k]) => !k.startsWith("$"))
      .map(([k, v]) => [k, v.$value.value]),
  );
  // The pairs the kit nests: a card (lg) around a control (md) at the 4px space-1 inset, a control (md) around
  // a tag or segment (sm) at 2px, and a segment (sm) around its button (xs) at 2px.
  assert.equal(r.lg - base.space["1"].$value.value, r.md);
  assert.equal(r.md - 2, r.sm);
  assert.equal(r.sm - 2, r.xs);
  assert.deepEqual(Object.keys(r), ["xs", "sm", "md", "lg", "full"]);
  assert.ok(r.xs < r.sm && r.sm < r.md && r.md < r.lg && r.lg < r.full);
});

test("the duration and easing scales are ordered and the reduced-motion output zeroes them", () => {
  const ms = ["fast", "base", "slow", "loop"].map((n) => tokenMs(`--u-motion-duration-${n}`));
  assert.deepEqual(
    ms,
    [...ms].sort((a, b) => a - b),
  );
  assert.equal(tokenMs("--u-motion-duration-instant"), 0);
  for (const name of Object.keys(base.motion).filter((n) => n.startsWith("easing-"))) {
    const [x1, , x2] = base.motion[name].$value;
    assert.ok(x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1, name);
  }
  const reduced = registry.roles;
  const durations = Object.values(reduced).filter((r) => r.category === "motion" && r.role === "duration");
  const tokensCss = read("dist/tokens.css");
  const block = tokensCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
  for (const role of durations.filter((r) => r.variant !== "instant")) {
    assert.equal(role.reduced, "0ms", role.css);
    assert.match(block, new RegExp(`${role.css}: 0ms;`), `${role.css} is zeroed under reduced motion`);
  }
  assert.doesNotMatch(block, /duration-instant/);
});

test("hover and pressed fills come from the state-layer tokens", () => {
  // The filled primary button inverts instead (a layer of primary over primary would not show); the three
  // transparent overrides remove a fill rather than set one.
  const EXEMPT = [
    /^\.u-button:(hover|active)/,
    /^\.u-button:disabled:hover/,
    /^\.u-button\[aria-disabled="true"\]:hover/,
  ];
  const checked = [];
  for (const d of all) {
    if (!/^background(-color|-image)?$/.test(d.property)) continue;
    const selectors = splitSelectors(d.selector).filter((s) => /:(hover|active)\b/.test(s));
    if (!selectors.length) continue;
    if (selectors.every((s) => EXEMPT.some((e) => e.test(s.trim().replace(/^\.u-root /, ""))))) continue;
    if (/^(transparent|none)$/.test(d.value.trim())) continue;
    checked.push(d);
    assert.match(d.value, /--u-state-(hover|pressed)-layer/, where(d));
  }
  assert.ok(checked.length > 20, `saw ${checked.length} state fills`);
  // Hover layers belong to :hover and pressed layers to :active.
  for (const d of checked) {
    if (/:hover/.test(d.selector) && !/:active/.test(d.selector))
      assert.match(d.value, /hover-layer/, where(d));
    if (/:active/.test(d.selector) && !/:hover/.test(d.selector))
      assert.match(d.value, /pressed-layer/, where(d));
  }
});

test("density: compact tightens the component properties and keeps the coarse-pointer targets", () => {
  const css = read("components/src/base.css");
  assert.match(css, /\[data-u-density="compact"\]\s*\{[^}]*--u-density-control: 36px/);
  const coarse =
    css.match(/@media \(any-pointer: coarse\)\s*\{\s*\[data-u-density="compact"\]\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(coarse, /--u-density-control: var\(--u-target-coarse\)/);
  assert.match(coarse, /--u-density-row: var\(--u-target-coarse\)/);
  const meta = JSON.parse(read("catalog/meta.json"));
  assert.deepEqual(meta.attributes["data-u-density"], ["comfortable", "compact"]);
  assert.equal(base.target.coarse.$value.value, 44);
  assert.equal(base.target.fine.$value.value, 24);
});
