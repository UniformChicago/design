import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { loadIcons, browserPage, symbolId, statusGeometry, STROKE_PX, SIZES } from "../../build/icons.mjs";
import { ICON_EXAMPLES } from "../../build/icon-examples.mjs";
import { verifyVendored } from "../../scripts/vendor-lucide.mjs";
import { lintDesign } from "../../agent/lint.mjs";
import { budgets } from "../../scripts/budgets.mjs";
import { LUCIDE, icon as siteIcon } from "../../site/icons.js";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/${path}`, "utf8");
const icons = loadIcons(root);
const byName = new Map(icons.map((i) => [i.name, i]));
const sprite = read("dist/icons.svg");
const manifest = JSON.parse(read("dist/icons.json"));

test("documented icon sprite references resolve to shipped manifest symbols", () => {
  const symbols = new Set(manifest.icons.flatMap((icon) => Object.values(icon.symbols)));
  const references = [...read("docs/icons.md").matchAll(/<use\s+href="[^"]*#(u-icon-[\w-]+)"/g)];
  assert.ok(references.length > 0, "the usage guide includes copyable sprite examples");
  for (const [, symbol] of references) {
    assert.ok(symbols.has(symbol), `docs/icons.md references shipped symbol ${symbol}`);
    assert.ok(sprite.includes(`id="${symbol}"`), `${symbol} exists in the built sprite`);
  }
});

// Vendoring

test("vendored Lucide files match the recorded upstream hashes, and nothing extra is vendored", () => {
  assert.deepEqual(verifyVendored(), []);
  const provenance = JSON.parse(read("vendor/lucide/provenance.json"));
  assert.match(provenance.version, /^\d+\.\d+\.\d+$/);
  assert.match(provenance.integrity, /^sha512-/);
  const listed = JSON.parse(read("vendor/lucide/manifest.json")).icons.map((i) => i.name);
  assert.deepEqual(readdirSync(`${root}/vendor/lucide/icons`).sort(), listed.map((n) => `${n}.svg`).sort());
  for (const name of ["LICENSE.txt", "provenance.json"])
    assert.equal(read(`dist/vendor/lucide/${name}`), read(`vendor/lucide/${name}`));
  // lucide-static is a scratch download, never a dependency.
  const pkg = JSON.parse(read("package.json"));
  assert.ok(!JSON.stringify(pkg).includes("lucide"));
});

test("NOTICE covers Lucide with its license text", () => {
  const notice = read("NOTICE");
  assert.match(notice, /Lucide/);
  assert.match(notice, /ISC License/);
  assert.match(notice, /Feather/);
  assert.match(read("vendor/lucide/LICENSE.txt"), /ISC License/);
});

// Naming

const SIZE_WORDS = /(^|-)(16|20|24|xs|sm|md|lg|xl|small|medium|large|mini|tiny|big)(-|$)/;
const COLOR_WORDS =
  /(^|-)(red|green|blue|yellow|orange|purple|pink|black|white|gray|grey|brown|fill|filled|solid|outline|outlined|duotone|color|colour)(-|$)/;
// Words that are not nouns: a custom name starts with the thing it shows.
const NOT_NOUN_FIRST = new Set(
  "new open closed virtual under over add remove delete create edit show hide go get set make big small old fast red green blue".split(
    " ",
  ),
);

test("icon names are lowercase-hyphen with no size or color in them, and are unique", () => {
  const names = icons.map((i) => i.name);
  assert.equal(new Set(names).size, names.length, "a name is used twice (Lucide and custom included)");
  for (const name of names) {
    assert.match(name, /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, name);
    // Lucide's own trailing digit (trash-2, user-round) is a variant number, not a size.
    assert.doesNotMatch(name.replace(/-\d$/, ""), SIZE_WORDS, `${name}: a size in the name`);
    assert.doesNotMatch(name, COLOR_WORDS, `${name}: a color or fill style in the name`);
  }
  for (const icon of icons.filter((i) => i.source === "custom"))
    assert.ok(!NOT_NOUN_FIRST.has(icon.name.split("-")[0]), `${icon.name}: start with the noun`);
});

test("no custom icon reuses any Lucide name, shipped or not (the full upstream list in the vendored files)", () => {
  const upstream = JSON.parse(read("vendor/lucide/names.json"));
  assert.ok(upstream.length > 1500, "names.json lists the whole upstream package");
  assert.ok(upstream.includes("house") && upstream.includes("school"));
  assert.equal(
    JSON.parse(read("vendor/lucide/provenance.json")).files["names.json"],
    createHash("sha256")
      .update(readFileSync(`${root}/vendor/lucide/names.json`))
      .digest("hex"),
  );
  const all = new Set(upstream);
  for (const icon of icons.filter((i) => i.source === "lucide")) assert.ok(all.has(icon.name), icon.name);
  for (const icon of icons.filter((i) => i.source === "custom"))
    assert.ok(!all.has(icon.name), `${icon.name} is also a Lucide icon: use Lucide's`);
});

// Recognition

test("every icon has a label and keywords; abstract ones are flagged; custom glyphs say so in their entries", () => {
  for (const icon of icons) {
    assert.ok(icon.label, `${icon.name}: label`);
    assert.ok(icon.keywords.length >= 1, `${icon.name}: keywords`);
    assert.equal(typeof icon.abstract, "boolean", `${icon.name}: abstract must be true or false`);
  }
  for (const icon of icons) assert.ok(icon.keywords.length <= 6, `${icon.name}: at most six keywords`);
  for (const icon of icons.filter((i) => i.source === "custom")) {
    assert.ok(icon.keywords.length >= 3, `${icon.name}: a custom glyph needs at least three search keywords`);
  }
  // The review and neutral pictograms mean nothing without words.
  for (const name of ["status-neutral", "review-needed", "review-approved", "review-rejected"])
    assert.equal(byName.get(name).abstract, true, name);
});

test("the design lint flags an abstract icon without a label and accepts a labeled one", () => {
  const catalog = JSON.parse(read("dist/catalog.json"));
  assert.ok(catalog.icons.abstract.includes("hoa") && !catalog.icons.abstract.includes("house"));
  const bare = (name, around = (s) => s) =>
    lintDesign(
      around(`<svg class="u-icon" aria-hidden="true"><use href="icons.svg#u-icon-${name}"/></svg>`),
      catalog,
    ).filter((f) => f.rule === "abstract-icon-label");
  assert.equal(bare("hoa").length, 1);
  assert.equal(bare("listing-sold-20").length, 1, "the optical-size symbol is the same icon");
  assert.equal(bare("house").length, 0);
  assert.equal(bare("hoa", (s) => `<p>${s} Dues</p>`).length, 0);
  assert.equal(bare("hoa", (s) => `<button type="button" aria-label="Dues">${s}</button>`).length, 0);
  assert.equal(
    lintDesign(
      '<svg class="u-icon" role="img" aria-label="Dues"><use href="icons.svg#u-icon-hoa"/></svg>',
      catalog,
    ).length,
    0,
  );
  assert.equal(
    lintDesign('<svg class="u-icon" role="img"><use href="icons.svg#u-icon-hoa"/></svg>', catalog).filter(
      (f) => f.rule === "abstract-icon-label",
    ).length,
    1,
  );
});

// Construction

const attr = (svg, name) => new RegExp(`<svg\\b[^>]*\\b${name}="([^"]*)"`).exec(svg)?.[1];

test("custom drawings follow the construction spec: grid, stroke per size, round caps, currentColor", () => {
  for (const icon of icons.filter((i) => i.source === "custom" && i.optical))
    for (const size of SIZES) {
      const svg = icon.drawings[size].svg;
      const where = `${icon.name} at ${size}`;
      assert.equal(attr(svg, "viewBox"), `0 0 ${size} ${size}`, where);
      assert.equal(Number(attr(svg, "stroke-width")), STROKE_PX[size], `${where}: stroke width`);
      assert.equal(attr(svg, "stroke"), "currentColor", where);
      assert.equal(attr(svg, "fill"), "none", where);
      assert.equal(attr(svg, "stroke-linecap"), "round", where);
      assert.equal(attr(svg, "stroke-linejoin"), "round", where);
      const drawn = svg.replace(/^<svg[^>]*>/, "");
      assert.doesNotMatch(
        drawn,
        /\b(?:style|transform|class|stroke-width|fill|stroke)=/,
        `${where}: styled in an element`,
      );
      assert.doesNotMatch(drawn, /#[0-9a-f]{3,8}\b|rgb|data:|href/i, where);
    }
  assert.deepEqual(STROKE_PX, { 16: 1.5, 20: 1.75, 24: 2 });
});

test("a custom glyph is drawn separately for 16, 20 and 24 (the three drawings differ)", () => {
  for (const icon of icons.filter((i) => i.source === "custom" && i.optical)) {
    const d = SIZES.map((s) => icon.drawings[s].inner);
    assert.equal(new Set(d).size, 3, `${icon.name}: the drawings are the same at two sizes`);
  }
});

test("the status pictograms take their shape and glyph from tokens/registry.json", () => {
  const roles = JSON.parse(read("tokens/registry.json")).roles;
  for (const role of ["success", "warning", "danger", "info"]) {
    const { glyph, shape } = roles[`color.${role}`].status;
    const icon = byName.get(`status-${role}`);
    assert.ok(icon, `status-${role}`);
    assert.equal(icon.drawings[24], statusGeometry(shape, glyph));
  }
  // The stylesheet's marker and the pictograms name the same shapes.
  const css = read("components/src/theme.css");
  for (const [role, shape] of [
    ["success", "circle"],
    ["warning", "triangle"],
    ["danger", "octagon"],
    ["info", "square"],
  ]) {
    assert.equal(roles[`color.${role}`].status.shape, shape);
    assert.match(css, new RegExp(`${role}\\s+${shape}`));
  }
  for (const name of ["status-neutral", "review-needed", "review-approved", "review-rejected"])
    assert.ok(byName.has(name), name);
  assert.throws(() => statusGeometry("blob", "check"), /no drawing for the shape/);
});

// Delivery

test("every icon is a symbol in the sprite and a file in dist/icons, and the manifest lists them", () => {
  const ids = [...sprite.matchAll(/<symbol id="([^"]+)" viewBox="([^"]+)"([^>]*)>([\s\S]*?)<\/symbol>/g)];
  const expected = icons.flatMap((i) => (i.optical ? SIZES : [24]).map((s) => symbolId(i.name, s)));
  assert.deepEqual(ids.map((m) => m[1]).sort(), expected.sort());
  for (const [, id, viewBox, attrs, body] of ids) {
    const size = Number(/-(16|20)$/.test(id) ? id.match(/-(16|20)$/)[1] : 24);
    const base = id.replace(/^u-icon-/, "").replace(/-(16|20)$/, "");
    const icon = byName.get(base);
    assert.ok(icon, id);
    assert.equal(viewBox, `0 0 ${size} ${size}`);
    assert.equal(body, icon.optical ? icon.drawings[size].inner : icon.drawings[24], id);
    const file = read(`dist/icons/${base}${size === 24 ? "" : `-${size}`}.svg`);
    assert.ok(file.includes(`>${body}</svg>`), `${id}: file and symbol differ`);
    if (icon.optical) assert.match(attrs, new RegExp(`stroke-width="${STROKE_PX[size]}"`), id);
    else assert.doesNotMatch(attrs, /stroke-width/, `${id}: Lucide and status symbols take .u-icon's stroke`);
    assert.doesNotMatch(body, /\b(?:style|class)=|fill="#|stroke="#|<script|<image|data:/i, id);
  }
  const files = readdirSync(`${root}/dist/icons`).filter((f) => f.endsWith(".svg"));
  assert.equal(
    files.length,
    icons.reduce((n, i) => n + (i.optical ? 3 : 1), 0),
  );
  assert.equal(manifest.count, icons.length);
  assert.deepEqual(
    manifest.icons.map((i) => i.name),
    icons.map((i) => i.name),
  );
  for (const entry of manifest.icons) {
    assert.ok(["lucide", "custom"].includes(entry.source));
    assert.deepEqual(entry.sizes, [16, 20, 24]);
    assert.equal(typeof entry.abstract, "boolean");
    assert.ok(entry.keywords.length && entry.label, entry.name);
    for (const id of Object.values(entry.symbols)) assert.ok(sprite.includes(`id="${id}"`), id);
    assert.ok(existsSync(`${root}/dist/${entry.file}`));
  }
});

test("Lucide drawings are stroke-only at 24 and take their stroke per size from the stylesheet", () => {
  for (const icon of icons.filter((i) => i.source === "lucide")) {
    assert.ok(icon.drawings[24].length > 10, icon.name);
    assert.doesNotMatch(
      icon.drawings[24],
      /\b(?:stroke-width="|fill="(?!currentColor"))/,
      `${icon.name}: styled in the drawing`,
    );
  }
  const css = read("components/src/icon.css");
  const rule = (size) =>
    new RegExp(`\\.u-icon--${size}\\s*\\{[^}]*--u-icon-stroke:\\s*([\\d.]+)`).exec(css)?.[1];
  for (const size of SIZES)
    assert.equal(Number(rule(size)), (STROKE_PX[size] * 24) / size, `.u-icon--${size}`);
});

test("the sprite and manifest stay within their budgets", () => {
  assert.ok(
    gzipSync(sprite).length <= budgets["icons.svg"],
    `icons.svg ${gzipSync(sprite).length} gzip bytes`,
  );
  assert.ok(gzipSync(read("dist/icons.json")).length <= budgets["icons.json"], "icons.json");
  assert.ok(icons.filter((i) => i.source === "lucide").length >= 100);
});

test("the docs site's inline icons are the vendored Lucide drawings", () => {
  for (const [key, lucide] of Object.entries(LUCIDE)) {
    const drawing = byName.get(lucide).drawings[24];
    assert.ok(siteIcon(key).includes(`>${drawing}</svg>`), key);
  }
});

test("dist/icons.html is a small reference: every icon by name linking to its file, no script, a link to the browser", () => {
  const page = read("dist/icons.html");
  for (const icon of icons) {
    assert.ok(page.includes(`data-icon="${icon.name}"`), icon.name);
    assert.ok(page.includes(`href="icons/${icon.name}.svg"`), icon.name);
    assert.ok(page.includes(`icons.svg#${symbolId(icon.name, 24)}"`), icon.name);
  }
  assert.doesNotMatch(page, /\sstyle=|<script|data:/);
  assert.match(page, /href="https:\/\/design\.uniformrealestate\.com\/icons\/"/);
  assert.ok(page.length < 60_000, "stays small");
});

test("the docs site's icon browser carries the symbol id for each size the detail panel shows", () => {
  const page = browserPage(icons, { version: "0.0.0" }, { root: "../", head: "", header: "", footer: "" });
  for (const icon of icons) {
    assert.ok(page.includes(`data-icon="${icon.name}"`), icon.name);
    for (const size of SIZES)
      assert.ok(
        page.includes(`data-s${size}="${symbolId(icon.name, icon.optical ? size : 24)}"`),
        `${icon.name} ${size}`,
      );
  }
  assert.doesNotMatch(page, /\sstyle=|<script/);
});

test("the browser has one inspector body, filtered navigation and three global optical sizes", () => {
  const page = browserPage(icons, { version: "0.0.0" }, { root: "../", head: "", header: "", footer: "" });
  for (const id of [
    "ip-detail",
    "ip-detail-title",
    "ip-inspector",
    "ip-previous",
    "ip-next",
    "ip-sprite",
    "ip-inline",
    "ip-context",
  ])
    assert.equal(
      (page.match(new RegExp(`id="${id}"`, "g")) || []).length,
      1,
      `${id} is not duplicated for each viewport`,
    );
  assert.equal((page.match(/name="ip-preview-size"/g) || []).length, 0);
  assert.equal((page.match(/name="ip-size"/g) || []).length, 3);
  assert.doesNotMatch(page, /Snippet size|Example data|ip-context-action|ip-context-nav/);
  assert.equal((page.match(/data-copy-target="ip-inline"/g) || []).length, 1);
  assert.match(page, /<details[^>]*id="ip-markup">[\s\S]*data-copy-target="ip-sprite"/);

  assert.match(page, /<section[^>]*id="ip-inspector"[^>]*aria-label="Icon preview"/);
  assert.doesNotMatch(page, /<dialog|ip-inspector-empty/);
});

test("the published package carries no icon browser assets or docs chrome", () => {
  const packed = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: root, encoding: "utf8" }),
  );
  const files = packed[0].files.map((f) => f.path);
  assert.ok(files.includes("dist/icons.html"));
  assert.deepEqual(
    files.filter((f) => /icons-page|icons-theme|(^|\/)shell\.(css|js)$/.test(f)),
    [],
  );
});

test("directional icons are flagged mirror in the manifest and mirrored by icon.css under :dir(rtl)", () => {
  const flagged = manifest.icons
    .filter((i) => i.mirror)
    .map((i) => i.name)
    .sort();
  assert.ok(
    flagged.includes("arrow-left") && flagged.includes("chevron-right") && flagged.includes("undo-2"),
  );
  assert.deepEqual(
    flagged,
    JSON.parse(read("vendor/lucide/manifest.json"))
      .icons.filter((i) => i.mirror)
      .map((i) => i.name)
      .sort(),
  );
  const css = read("components/src/icon.css");
  const mirrored = [...css.matchAll(/:dir\(rtl\):has\(use\[href\$="#u-icon-([\w-]+)"\]\)/g)]
    .map((m) => m[1])
    .sort();
  assert.deepEqual(mirrored, flagged);
  for (const icon of manifest.icons)
    if (icon.source === "custom") assert.equal(icon.mirror, false, icon.name);
});

test("the design lint flags an icon that is both aria-hidden and labeled", () => {
  const catalog = JSON.parse(read("dist/catalog.json"));
  const rules = (html) => lintDesign(html, catalog).map((f) => f.rule);
  assert.deepEqual(
    rules(
      '<svg class="u-icon" aria-hidden="true" role="img" aria-label="Home"><use href="i.svg#u-icon-house"/></svg>',
    ),
    ["icon-hidden-label"],
  );
  assert.deepEqual(
    rules('<svg class="u-icon" aria-hidden="true" aria-label="Home"><use href="i.svg#u-icon-house"/></svg>'),
    ["icon-hidden-label"],
  );
  assert.deepEqual(
    rules('<svg class="u-icon" aria-hidden="true"><use href="i.svg#u-icon-house"/></svg>'),
    [],
  );
  assert.deepEqual(
    rules('<svg class="u-icon" role="img" aria-label="Home"><use href="i.svg#u-icon-house"/></svg>'),
    [],
  );
});

test("every shipped icon has authored usage and adding an icon without it fails the browser build", () => {
  assert.deepEqual(Object.keys(ICON_EXAMPLES).sort(), icons.map((icon) => icon.name).sort());
  const kinds = new Set(["button", "link", "fact", "status", "reorder"]);
  const shell = { root: "../", head: "", header: "", footer: "" };
  const page = browserPage(icons, { version: "0.0.0" }, shell);
  for (const icon of icons) {
    const { kind, label } = ICON_EXAMPLES[icon.name];
    assert.ok(kinds.has(kind), `${icon.name}: supported example presentation`);
    assert.ok(label.trim().length > 2, `${icon.name}: useful example label`);
    assert.ok(
      page.includes(`data-icon="${icon.name}" data-example-kind="${kind}" data-example-label="${label}"`),
      `${icon.name}: authored usage reaches the browser`,
    );
  }
  assert.throws(
    () => browserPage([{ ...icons[0], name: "unplanned-icon" }], { version: "0.0.0" }, shell),
    /Missing usage example for icon: unplanned-icon/,
  );
});

test("icon usage distinguishes overflow actions, reordering and abstract property facts", () => {
  for (const name of ["ellipsis", "ellipsis-vertical", "chevron-down"]) {
    assert.equal(ICON_EXAMPLES[name].kind, "button", name);
  }
  assert.equal(ICON_EXAMPLES["grip-vertical"].kind, "reorder");
  assert.match(ICON_EXAMPLES.hoa.label, /HOA/);
  assert.match(ICON_EXAMPLES["listing-open-house"].label, /Open house/);
  assert.match(ICON_EXAMPLES["square-parking"].label, /parking/);
});
