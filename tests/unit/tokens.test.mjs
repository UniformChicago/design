import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  parseHex,
  hexToOklch,
  rgbToOklch,
  gamutMap,
  oklabToLinear,
  oklchToOklab,
  contrast,
  composite,
  quantize,
  deltaE,
  simulate,
  apca,
} from "../../build/color.mjs";
import {
  loadSources,
  resolveTheme,
  solveTone,
  contrastPairs,
  solveGlass,
  glassBackdrops,
  validateBrand,
  minPairwise,
  cvdDistance,
  MODES,
  CONTRASTS,
} from "../../build/theme.mjs";
import { tokenTable, companionNames } from "../../build/tokens-out.mjs";
import { emitDtcg, validateDocument, validateResolver, resolveTokens } from "../../build/dtcg.mjs";

const root = new URL("../..", import.meta.url).pathname;
const sources = loadSources(root);
const model = resolveTheme(sources);
const table = tokenTable(sources, model);
const { registry, system } = sources;
const combos = model.brands.flatMap((brand) =>
  MODES.flatMap((mode) => CONTRASTS.map((level) => ({ brand, mode, level }))),
);
const solved = ({ brand, mode, level }) => model.combos[brand][mode][level];
const over = (fg, bg) => ((fg.alpha ?? 1) < 1 ? quantize(composite(fg.rgb, fg.alpha, bg)) : fg.rgb);
const dist = (p) => JSON.parse(readFileSync(`${root}/dist/${p}`, "utf8"));

test("color math round-trips sRGB through OKLCH and matches known values", () => {
  for (const hex of ["#000000", "#ffffff", "#14212b", "#c8402a", "#8fc3d9", "#808080"]) {
    const back = gamutMap(hexToOklch(hex)).map((c) => Math.round(c * 255));
    assert.deepEqual(
      back,
      parseHex(hex).map((c) => Math.round(c * 255)),
      hex,
    );
  }
  assert.ok(Math.abs(hexToOklch("#ffffff")[0] - 1) < 1e-4);
  assert.ok(Math.abs(contrast(parseHex("#000000"), parseHex("#ffffff")) - 21) < 1e-9);
  assert.ok(Math.abs(contrast(parseHex("#777777"), parseHex("#ffffff")) - 4.48) < 0.01);
  // APCA: black text on white is about Lc 106; white on black about -108.
  assert.ok(Math.abs(apca([0, 0, 0], [1, 1, 1]) - 106.04) < 0.1);
  assert.ok(Math.abs(apca([1, 1, 1], [0, 0, 0]) + 107.88) < 0.1);
});

test("ramps: every tone is in the sRGB gamut and lightness rises monotonically with tone", () => {
  for (const brand of model.brands)
    for (const [name, palette] of Object.entries(model.palettes[brand])) {
      const tones = Object.keys(palette.tones).map(Number);
      assert.ok(tones.length >= 11 && tones.length <= 13, `${brand} ${name}: ${tones.length} tones`);
      let last = -1;
      for (const tone of tones.sort((a, b) => a - b)) {
        const step = palette.tones[tone];
        // The mapped color is in gamut before rounding: linear channels within 0..1.
        const lin = oklabToLinear(oklchToOklab(rgbToOklch(gamutMap(step.lch))));
        assert.ok(
          lin.every((c) => c > -1e-6 && c < 1 + 1e-6),
          `${brand} ${name}.${tone} out of gamut`,
        );
        const L = rgbToOklch(step.rgb)[0];
        assert.ok(L > last, `${brand} ${name}.${tone}: lightness ${L} not above ${last}`);
        assert.ok(Math.abs(L - tone / 100) < 0.01, `${brand} ${name}.${tone}: lightness ${L}`);
        last = L;
      }
    }
});

test("solver: binary search converges to the smallest lightness change that passes", () => {
  const white = [1, 1, 1];
  const start = { lch: [0.7, 0.1, 250] };
  const result = solveTone(start, [white], 4.5);
  assert.ok(result.adjusted);
  assert.ok(result.width <= 1e-5 && result.iterations < 60, JSON.stringify(result));
  assert.ok(contrast(result.rgb, white) >= 4.5);
  // One rendered step lighter fails: the answer is the boundary, not just any passing color.
  const lighter = quantize(gamutMap([result.L + 0.004, 0.1, 250]));
  assert.ok(contrast(lighter, white) < 4.5);
  // A preferred color that already passes is kept exactly.
  const keep = solveTone({ lch: hexToOklch("#14212b"), rgb: parseHex("#14212b") }, [white], 4.5);
  assert.equal(keep.adjusted, false);
  // Impossible targets report failure instead of returning a failing color.
  assert.equal(solveTone({ lch: [0.5, 0, 0] }, [[0.5, 0.5, 0.5]], 22), null);
});

test("solver: a color drawn on both white and black finds the band between them", () => {
  const [white, black] = [
    [1, 1, 1],
    [0, 0, 0],
  ];
  // Neither end passes 3:1 on both, so the answer is a mid tone, at the band's edge nearest the preference.
  const result = solveTone({ lch: [0.3, 0.15, 285] }, [white], 3, 0, [{ backgrounds: [black], ratio: 3 }]);
  assert.ok(result?.adjusted, JSON.stringify(result));
  assert.ok(contrast(result.rgb, white) >= 3 && contrast(result.rgb, black) >= 3);
  assert.ok(result.width <= 1e-5 && result.iterations < 60, JSON.stringify(result));
  const darker = quantize(gamutMap([result.L - 0.004, 0.15, 285]));
  assert.ok(contrast(darker, black) < 3, "one step darker fails: the edge, not just any passing tone");
});

test("focus: the ring holds 3:1 on the inverse surface as well as the surfaces, at both contrast levels", () => {
  const focus = contrastPairs(registry).filter((p) => p.path === "color.focus");
  assert.ok(focus.some((p) => p.on === "color.inverse-surface" && p.kind === "indicator"));
  for (const combo of combos) {
    const s = solved(combo);
    const label = `${combo.brand}/${combo.mode}/${combo.level}`;
    for (const on of ["surface", "surface-raised"])
      assert.ok(contrast(s.focus.rgb, s[on].rgb) >= system.contrast[combo.level].ui, `${label} on ${on}`);
    assert.ok(contrast(s.focus.rgb, s["inverse-surface"].rgb) >= 3, `${label} on inverse-surface`);
  }
});

test("solver: every registered role pair meets its policy in every brand × mode × contrast", () => {
  let pairs = 0;
  for (const combo of combos) {
    const s = solved(combo);
    const policy = system.contrast[combo.level];
    const opacities = ["hover-opacity", "pressed-opacity"].map((k) => system.states[k][combo.mode]);
    for (const { path, on, kind, states } of contrastPairs(registry)) {
      const fg = s[path.slice(6)];
      const base = s[on.slice(6)].rgb;
      const bgs = [base];
      if (states) for (const o of opacities) bgs.push(quantize(composite(s.primary.rgb, o, base)));
      for (const bg of bgs) {
        pairs++;
        const ratio = contrast(over(fg, bg), bg);
        assert.ok(
          ratio >= policy[kind],
          `${combo.brand}/${combo.mode}/${combo.level} ${path} on ${on}: ${ratio.toFixed(2)}`,
        );
      }
    }
  }
  assert.ok(pairs > 500, `${pairs} pairs`);
  // Every adjusted role converged.
  for (const row of model.report.solver)
    if (row.adjusted) assert.ok(row.width <= 1e-5 && row.iterations < 60, JSON.stringify(row));
});

test("meaning roles never share a value with each other or with brand, primary and link", () => {
  const meaning = ["focus", "success", "warning", "danger", "info"];
  const brandish = ["primary", "brand", "link"];
  for (const combo of combos) {
    const s = solved(combo);
    for (let i = 0; i < meaning.length; i++) {
      for (let j = i + 1; j < meaning.length; j++)
        assert.ok(deltaE(s[meaning[i]].rgb, s[meaning[j]].rgb) >= 0.03, `${meaning[i]} ~ ${meaning[j]}`);
      for (const b of brandish)
        assert.ok(
          deltaE(s[meaning[i]].rgb, s[b].rgb) >= 0.03,
          `${combo.brand}/${combo.mode}/${combo.level}: ${meaning[i]} ~ ${b}`,
        );
    }
  }
});

test("a brand input that targets a meaning role is refused", () => {
  const brand = structuredClone(sources.brands.uniform);
  for (const role of ["focus", "success", "warning", "danger", "info", "chart-1"]) {
    const bad = structuredClone(brand);
    bad.roles[role] = { light: "{key.signal}", dark: "{key.signal}" };
    assert.throws(() => validateBrand(bad, registry), /system-owned meaning role/, role);
  }
  const unknown = structuredClone(brand);
  unknown.roles["made-up"] = { light: "{key.signal}", dark: "{key.signal}" };
  assert.throws(() => validateBrand(unknown, registry), /unknown role/);
  const missing = structuredClone(brand);
  delete missing.roles.surface;
  assert.throws(() => validateBrand(missing, registry), /missing color.surface/);
});

test("the neutral default carries no Uniform color, and the Uniform brand keeps its keys", () => {
  const keys = new Set(Object.values(sources.brands.uniform.keys).map((h) => h.toLowerCase()));
  keys.delete("#ffffff");
  for (const mode of MODES)
    for (const level of CONTRASTS)
      for (const [role, value] of Object.entries(model.combos.neutral[mode][level]))
        if (value.rgb)
          assert.ok(
            !keys.has(
              "#" +
                value.rgb
                  .map((c) =>
                    Math.round(c * 255)
                      .toString(16)
                      .padStart(2, "0"),
                  )
                  .join(""),
            ),
            `neutral ${role}`,
          );
  const light = model.combos.uniform.light.standard;
  assert.equal(light.surface.source, "key.white");
  assert.equal(light.brand.adjusted, false);
});

test("data visualization: eight series plus other stay apart under three simulated deficiencies", () => {
  // The simulation itself: white is preserved; red and green collapse onto one hue for protanopia and
  // deuteranopia but keep distinct hues for tritanopia.
  const [red, green] = [
    [1, 0, 0],
    [0, 0.6, 0],
  ];
  const hue = (rgb) => rgbToOklch(rgb)[2];
  const hueGap = (a, b) => Math.min(Math.abs(hue(a) - hue(b)), 360 - Math.abs(hue(a) - hue(b)));
  assert.ok(hueGap(red, green) > 100);
  for (const type of ["protanopia", "deuteranopia", "tritanopia"])
    assert.deepEqual(
      simulate([1, 1, 1], type).map((c) => +c.toFixed(3)),
      [1, 1, 1],
    );
  assert.ok(hueGap(simulate(red, "protanopia"), simulate(green, "protanopia")) < 2);
  assert.ok(hueGap(simulate(red, "deuteranopia"), simulate(green, "deuteranopia")) < 2);
  assert.ok(hueGap(simulate(red, "tritanopia"), simulate(green, "tritanopia")) > 100);
  assert.ok(cvdDistance(red, green) < deltaE(red, green));
  const { dataviz } = system;
  for (const combo of combos) {
    const s = solved(combo);
    const series = Array.from({ length: dataviz.count }, (_, i) => s[`chart-${i + 1}`].rgb);
    assert.equal(series.length, 8);
    const label = `${combo.brand}/${combo.mode}/${combo.level}`;
    assert.ok(minPairwise(series) >= dataviz.minDifference, `${label}: ${minPairwise(series)}`);
    assert.ok(
      minPairwise([...series, s["chart-other"].rgb]) >= dataviz.minDifferenceWithOther,
      `${label} with other`,
    );
    for (const c of series)
      for (const status of ["success", "warning", "danger", "info"])
        assert.ok(deltaE(c, s[status].rgb) >= dataviz.minStatusDifference, `${label} vs ${status}`);
  }
});

test("glass: the solved tint is the smallest opacity that keeps every allowed role readable", () => {
  const sheenValue = sources.base.glass["tint-sheen"].$value;
  const grays = Array.from({ length: 256 }, (_, i) => [i / 255, i / 255, i / 255]);
  for (const combo of combos) {
    const s = solved(combo);
    const need = system.contrast[combo.level].text;
    // The tint is the surface moved by the mode's lightness shift, away from its text; the sheen covers
    // the fill only where the mode draws it there (system.glass).
    const shift = system.glass.tint[combo.mode];
    assert.ok(
      shift === 0 || Math.sign(shift) === (combo.mode === "dark" ? -1 : 1),
      "tint moves away from text",
    );
    if (!shift) assert.deepEqual(s.__glass.tint.rgb, s.surface.rgb);
    else assert.ok(Math.abs(s.__glass.tint.L - (s.surface.L + shift)) < 1e-9);
    const sheen = system.glass.sheen[combo.mode] === "fill" ? sheenValue : 0;
    assert.equal(s.__glass.fill, sheen);
    for (const [material, roles] of Object.entries(system.glass.materials)) {
      if (material.startsWith("$")) continue;
      assert.deepEqual(roles, ["color.on-surface"], "glass carries primary text only");
      const alpha = s.__glass[material];
      const texts = roles.map((r) => s[r.slice(6)].rgb);
      const worst = (a) =>
        Math.min(
          ...grays.flatMap((g) =>
            glassBackdrops(s.__glass.tint.rgb, a, g, sheen).flatMap((bg) =>
              texts.map((t) => contrast(t, bg)),
            ),
          ),
        );
      const label = `${combo.brand}/${combo.mode}/${combo.level} ${material}`;
      assert.ok(worst(alpha) >= need, `${label} at ${alpha}`);
      assert.ok(worst(alpha - 0.01) < need, `${label}: ${alpha} is not the smallest opacity`);
      assert.equal(solveGlass(s.__glass.tint.rgb, texts, need, sheen), alpha);
    }
    assert.equal(s.__glass.frosted, s.__glass.glass, "both materials carry the same text, so one tint");
  }
});

test("DTCG: the validator accepts the published files and rejects malformed ones", () => {
  const files = emitDtcg(sources, model, table);
  for (const [path, doc] of Object.entries(files)) {
    if (path.endsWith("registry.json")) continue;
    const errors = path.endsWith("resolver.json") ? validateResolver(doc) : validateDocument(doc, path);
    assert.deepEqual(errors, [], path);
    assert.deepEqual(dist(path), doc, `dist/${path} is current`);
  }
  assert.deepEqual(validateDocument(sources.base, "base"), []);
  const bad = [
    [{ "a.b": { $type: "number", $value: 1 } }, /never contain/],
    [{ $x: 1 }, /not allowed/],
    [{ a: { $value: 1 } }, /no \$type/],
    [{ a: { $type: "dimension", $value: { value: 1, unit: "em" } } }, /unit must be/],
    [{ a: { $type: "dimension", $value: "4px" } }, /value, unit/],
    [{ a: { $type: "color", $value: "#fff" } }, /color is an object/],
    [{ a: { $type: "color", $value: { colorSpace: "cmyk", components: [0, 0, 0] } } }, /colorSpace/],
    [{ a: { $type: "color", $value: { colorSpace: "srgb", components: [2, 0, 0] } } }, /out of range/],
    [{ a: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0], hex: "#fff" } } }, /hex/],
    [{ a: { $type: "cubicBezier", $value: [2, 0, 0, 1] } }, /x values/],
    [{ a: { $type: "fontWeight", $value: "heavyish" } }, /fontWeight/],
    [{ a: { $type: "shadow", $value: { color: "{c}", offsetX: 1 } } }, /value, unit/],
    [{ a: { $type: "wobble", $value: 1 } }, /unknown \$type/],
  ];
  for (const [doc, pattern] of bad)
    assert.ok(
      validateDocument(doc).some((e) => pattern.test(e)),
      `${JSON.stringify(doc)}: ${validateDocument(doc)}`,
    );
  const resolver = files["tokens/resolver.json"];
  assert.ok(validateResolver({ ...resolver, version: "1.0" }).some((e) => /version/.test(e)));
  assert.ok(validateResolver({ ...resolver, resolutionOrder: [] }).some((e) => /resolutionOrder/.test(e)));
  assert.ok(
    validateResolver({
      ...resolver,
      modifiers: { ...resolver.modifiers, mode: { ...resolver.modifiers.mode, default: "dusk" } },
    }).some((e) => /default/.test(e)),
  );
  assert.ok(
    validateResolver({
      ...resolver,
      resolutionOrder: [...resolver.resolutionOrder, { $ref: "#/modifiers/mode" }],
    }).some((e) => /twice/.test(e)),
  );
});

test("DTCG resolver: every combination resolves to the engine's values, with alias errors caught", () => {
  const files = emitDtcg(sources, model, table);
  const load = (f) => files[`tokens/${f}`];
  const resolver = files["tokens/resolver.json"];
  for (const combo of combos) {
    const { tokens } = resolveTokens(
      resolver,
      { brand: combo.brand, mode: combo.mode, contrast: combo.level },
      load,
    );
    const s = solved(combo);
    for (const [path, role] of Object.entries(registry.roles)) {
      if (role.type !== "color" || !path.startsWith("color.")) continue;
      assert.equal(
        tokens.get(path).value.hex,
        table[path].values[combo.brand][combo.mode][combo.level].dtcg.hex,
      );
      assert.equal(tokens.get(path).value.hex, quantizeHex(s[path.slice(6)].rgb), path);
    }
    assert.equal(tokens.get("glass.tint-alpha-glass").value, s.__glass.glass);
  }
  // Defaults, case-insensitive inputs and input errors.
  const defaults = resolveTokens(resolver, {}, load).tokens;
  assert.equal(
    defaults.get("color.surface").value.hex,
    quantizeHex(model.combos.neutral.light.standard.surface.rgb),
  );
  assert.ok(resolveTokens(resolver, { Brand: "UNIFORM" }, load).tokens.get("color.brand"));
  assert.throws(() => resolveTokens(resolver, { mode: "dusk" }, load), /no context/);
  assert.throws(() => resolveTokens(resolver, { size: "large" }, load), /Unknown modifier/);
  assert.throws(() => resolveTokens(resolver, { mode: 1 }, load), /string/);
  const cyclic = {
    version: "2025.10",
    sets: {
      a: { sources: [{ x: { $type: "number", $value: "{y}" }, y: { $type: "number", $value: "{x}" } }] },
    },
    resolutionOrder: [{ $ref: "#/sets/a" }],
  };
  assert.throws(() => resolveTokens(cyclic, {}, load), /cycle/);
  const mistyped = {
    version: "2025.10",
    sets: {
      a: {
        sources: [{ x: { $type: "number", $value: 1 }, y: { $type: "color", $value: "{x}" } }],
      },
    },
    resolutionOrder: [{ $ref: "#/sets/a" }],
  };
  assert.throws(() => resolveTokens(mistyped, {}, load), /\$type color but its alias is number/);
});

const quantizeHex = (rgb) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

test("registry: every emitted custom property is registered, and every registered one is emitted", () => {
  const css =
    readFileSync(`${root}/dist/vars.css`, "utf8") + readFileSync(`${root}/dist/uniform.css`, "utf8");
  const declared = new Set([...css.matchAll(/(--u-[\w-]+)\s*:/g)].map((m) => m[1]));
  const registered = new Set(Object.values(registry.roles).map((r) => r.css));
  const internal = new Set(companionNames(table));
  for (const name of declared)
    assert.ok(registered.has(name) || internal.has(name), `${name} is not registered`);
  for (const name of registered) assert.ok(declared.has(name), `${name} is registered but not emitted`);
  for (const [path, role] of Object.entries(registry.roles)) {
    assert.ok(["sys", "comp"].includes(role.tier), path);
    assert.ok(
      role.axes.every((a) => a in registry.axes),
      path,
    );
    assert.equal(
      role.css,
      `--u-${role.category === "color-scheme" ? "color-scheme" : [role.category, role.role, role.variant].filter(Boolean).join("-")}`,
      path,
    );
  }
  const catalog = dist("catalog.json");
  for (const name of internal) assert.ok(!catalog.customProperties.includes(name), name);
  for (const attribute of ["data-u-theme", "data-u-brand", "data-u-contrast", "data-u-status"])
    assert.ok(catalog.attributes[attribute], attribute);
  assert.deepEqual(catalog.attributes["data-u-brand"], registry.axes.brand.values);
  assert.deepEqual(dist("tokens/registry.json").internal.customProperties, [...internal].sort());
});

test("compat.css aliases every renamed custom property, and nothing ships the old names", () => {
  const renames = JSON.parse(readFileSync(`${root}/build/renames-1.0.json`, "utf8"));
  const compat = readFileSync(`${root}/dist/compat.css`, "utf8");
  const design = readFileSync(`${root}/dist/design.css`, "utf8");
  for (const [old, now] of Object.entries(renames.customProperties)) {
    if (!old.startsWith("--u-")) continue;
    assert.ok(compat.includes(`${old}: var(${now});`), old);
    assert.ok(!new RegExp(`var\\(${old}[,)]`).test(design), `design.css still uses ${old}`);
    assert.ok(new RegExp(`${now}\\s*:`).test(design + readFileSync(`${root}/dist/uniform.css`, "utf8")), now);
  }
  for (const file of readdirSync(`${root}/components/src`)) {
    const source = readFileSync(`${root}/components/src/${file}`, "utf8");
    for (const old of Object.keys(renames.customProperties))
      assert.ok(!new RegExp(`var\\(${old}[,)]`).test(source), `${file} uses ${old}`);
  }
});
