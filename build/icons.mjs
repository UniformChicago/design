// Icons: the vendored Lucide set plus the custom real estate glyphs, built into dist/icons.svg (one symbol per
// icon), dist/icons/<name>.svg, dist/icons.json and the dist/icons.html reference page. See docs/icons.md for
// the construction spec the custom drawings are held to.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const SIZES = [16, 20, 24];
// Rendered stroke width in CSS pixels at each size; the custom drawings carry it in their own units.
export const STROKE_PX = { 16: 1.5, 20: 1.75, 24: 2 };
export const symbolId = (name, size = 24) => `u-icon-${name}${size === 24 ? "" : `-${size}`}`;

const esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const words = (name) => name.split("-").join(" ");
const sentence = (name) => words(name).replace(/^./, (c) => c.toUpperCase());

// The inner markup of a drawing: the elements between the <svg> tags, one per line, attributes on one line.
function inner(svg) {
  const body = svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^[\s\S]*?<svg\b[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
  return [...body.matchAll(/<(\w+)\b([^>]*?)\s*\/?>/g)]
    .map(([, tag, attrs]) => `<${tag} ${attrs.replace(/\s+/g, " ").trim()}/>`)
    .map((el) => el.replace(/ \/>$/, "/>"))
    .join("");
}

// Status pictograms: a shape and a glyph, both drawn on the 24 grid and scaled like Lucide's. The four
// status roles take theirs from tokens/registry.json (status.shape, status.glyph), the one place those are
// defined; the neutral and review pictograms name theirs in build/icons/custom.json.
const SHAPES = {
  circle: '<circle cx="12" cy="12" r="10"/>',
  square: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  triangle: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>',
  octagon: '<path d="M8.5 2.5h7l6 6v7l-6 6h-7l-6-6v-7z"/>',
  diamond: '<path d="M12 2.5 21.5 12 12 21.5 2.5 12z"/>',
  hexagon: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/>',
};
const GLYPHS = {
  check: () => '<path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  bang: (shape) =>
    shape === "triangle"
      ? '<path d="M12 9.5v4"/><path d="M12 17h.01"/>'
      : '<path d="M12 7.5v5"/><path d="M12 16h.01"/>',
  cross: () => '<path d="m9.5 9.5 5 5"/><path d="m14.5 9.5-5 5"/>',
  info: () => '<path d="M12 11v5"/><path d="M12 8h.01"/>',
  dash: () => '<path d="M8.5 12h7"/>',
  dot: () => '<path d="M12 12h.01"/>',
};
// The registry spells a glyph as the character it draws.
const GLYPH_NAMES = { "✓": "check", "!": "bang", "×": "cross", i: "info" };

export function statusGeometry(shape, glyph) {
  if (!SHAPES[shape]) throw new Error(`status pictogram: no drawing for the shape "${shape}"`);
  const name = GLYPH_NAMES[glyph] || glyph;
  if (!GLYPHS[name]) throw new Error(`status pictogram: no drawing for the glyph "${glyph}"`);
  return SHAPES[shape] + GLYPHS[name](shape);
}

// At most six search words: the name's own words first, then the upstream tags that are not noise (one
// short word or phrase, no repeats of a name word).
export const MAX_KEYWORDS = 6;
function curate(name, tags) {
  const own = name.split("-").filter((w) => w.length > 1 && !/^\d+$/.test(w));
  const rest = tags.filter((t) => /^[a-z][a-z ]{2,19}$/.test(t) && !own.includes(t));
  return [...new Set([...own, ...rest])].slice(0, MAX_KEYWORDS);
}

export function loadIcons(root) {
  const read = (path) => readFileSync(join(root, path), "utf8");
  const registry = JSON.parse(read("tokens/registry.json")).roles;
  const tags = JSON.parse(read("vendor/lucide/tags.json"));
  const icons = [];

  for (const { name, category, abstract, mirror } of JSON.parse(read("vendor/lucide/manifest.json")).icons)
    icons.push({
      name,
      source: "lucide",
      category,
      abstract,
      label: sentence(name),
      keywords: curate(name, tags[name] || []),
      mirror: Boolean(mirror),
      optical: false,
      drawings: { 24: inner(read(`vendor/lucide/icons/${name}.svg`)) },
    });

  const custom = JSON.parse(read("build/icons/custom.json"));
  for (const entry of custom.icons) {
    const drawings = {};
    for (const size of SIZES) {
      const svg = read(`build/icons/custom/${entry.name}.${size}.svg`);
      drawings[size] = { inner: inner(svg), svg };
    }
    icons.push({
      name: entry.name,
      source: "custom",
      category: entry.category,
      abstract: entry.abstract,
      label: entry.label,
      keywords: entry.keywords,
      optical: true,
      mirror: false,
      drawings,
    });
  }
  for (const entry of custom.status) {
    let { shape, glyph } = entry;
    if (entry.role) {
      const status = registry[`color.${entry.role}`]?.status;
      if (!status) throw new Error(`${entry.name}: tokens/registry.json has no status for ${entry.role}`);
      ({ shape, glyph } = status);
    }
    icons.push({
      name: entry.name,
      source: "custom",
      category: "status",
      abstract: entry.abstract,
      label: entry.label,
      keywords: entry.keywords,
      optical: false,
      mirror: false,
      status: { shape, glyph: GLYPH_NAMES[glyph] || glyph },
      drawings: { 24: statusGeometry(shape, glyph) },
    });
  }
  return icons.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

const rootAttributes = `fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"`;
const bodyOf = (icon, size) => (icon.optical ? icon.drawings[size].inner : icon.drawings[24]);

// Symbols: every icon at 24 as u-icon-<name>; a custom glyph also as u-icon-<name>-20 and -16, drawn for
// those sizes. Lucide and status symbols leave stroke-width unset: .u-icon sets it per size (icon.css).
export function sprite(icons, header) {
  const symbols = [];
  for (const icon of icons)
    for (const size of icon.optical ? [24, 20, 16] : [24]) {
      const stroke = icon.optical ? ` stroke-width="${STROKE_PX[size]}"` : "";
      symbols.push(
        `<symbol id="${symbolId(icon.name, size)}" viewBox="0 0 ${size} ${size}" ${rootAttributes}${stroke}>${bodyOf(icon, size)}</symbol>`,
      );
    }
  return `${header}<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join("\n")}\n</svg>\n`;
}

// One standalone file per icon (24), plus -20 and -16 for the custom glyphs. They draw in currentColor,
// which an <img> renders black; inline the markup or use the sprite to follow the text color.
export function iconFiles(icons) {
  const files = new Map();
  for (const icon of icons)
    for (const size of icon.optical ? SIZES : [24]) {
      const stroke = icon.optical ? STROKE_PX[size] : 2;
      files.set(
        `icons/${icon.name}${size === 24 ? "" : `-${size}`}.svg`,
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" ${rootAttributes} stroke-width="${stroke}">${bodyOf(icon, size)}</svg>\n`,
      );
    }
  return files;
}

export function manifest(icons, pkg) {
  return {
    name: pkg.name,
    version: pkg.version,
    sprite: "icons.svg",
    sizes: SIZES,
    stroke: {
      $comment:
        "Rendered stroke width in CSS pixels at each size. Custom drawings carry it; Lucide and status icons get it from .u-icon.",
      ...STROKE_PX,
    },
    count: icons.length,
    icons: icons.map((icon) => ({
      name: icon.name,
      source: icon.source,
      category: icon.category,
      label: icon.label,
      abstract: icon.abstract,
      keywords: icon.keywords,
      sizes: SIZES,
      optical: icon.optical,
      mirror: icon.mirror,
      symbols: Object.fromEntries(SIZES.map((size) => [size, symbolId(icon.name, icon.optical ? size : 24)])),
      file: `icons/${icon.name}.svg`,
    })),
  };
}

// What the catalog needs for the design lint: the spelling of every id and which glyphs need a label.
export const catalogSummary = (icons) => ({
  sprite: "icons.svg",
  prefix: "u-icon-",
  names: icons.map((icon) => icon.name),
  abstract: icons.filter((icon) => icon.abstract).map((icon) => icon.name),
});

// dist/icons.html: the icon browser. The grid and names are plain links to each icon's file, so the page works
// without a script; site/icons-page.js adds search, filters, the detail panel and copy. The docs header,
// stylesheet and scripts are the docs site's own (site/shell.css, workflows/theme.js, site/shell.js), gathered
// into dist by iconPageFiles() so the page stands on its own in the package and on the docs site.
const ROOT = new URL("..", import.meta.url).pathname;
const readRoot = (path) => readFileSync(join(ROOT, path), "utf8");
const categoryLabel = (id) => sentence(id);
const SOURCES = { custom: "Uniform custom", lucide: "Lucide" };
const GITHUB = "https://github.com/UniformChicago/design";
const GITHUB_MARK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>`;
const WORKSPACE_MARK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="18" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/></svg>`;

// Files the page needs beside it: one stylesheet, the theme script and one script.
export function iconPageFiles() {
  const strip = (code) => code.replace(/^export /gm, "").replace(/^import .*$/gm, "");
  return new Map([
    ["icons-page.css", `${readRoot("site/shell.css")}\n${readRoot("site/icons-page.css")}`],
    ["icons-theme.js", readRoot("workflows/theme.js")],
    [
      "icons-page.js",
      `${strip(readRoot("site/icons.js"))}\n${strip(readRoot("site/shell.js"))}\n${readRoot("site/icons-page.js")}`,
    ],
  ]);
}

export function referencePage(icons, pkg) {
  const notice = readRoot("NOTICE");
  if (!/custom glyphs[\s\S]*?are Apache-2\.0/.test(notice))
    throw new Error("NOTICE no longer states the custom glyph license");
  const customLicense = "Apache-2.0";
  const lucideLicense = "ISC";
  const use = (icon, size) =>
    `<svg class="u-icon u-icon--${size}" aria-hidden="true"><use href="icons.svg#${symbolId(icon.name, icon.optical ? size : 24)}"/></svg>`;
  const tile = (icon) => {
    const symbols = SIZES.map((s) => ` data-s${s}="${symbolId(icon.name, icon.optical ? s : 24)}"`).join("");
    return `<li><a class="ip-tile" href="icons/${icon.name}.svg" data-icon="${icon.name}" data-label="${esc(icon.label)}" data-keywords="${esc(icon.keywords.join(", "))}" data-category="${icon.category}" data-category-label="${esc(categoryLabel(icon.category.replace(/-/g, " ")))}" data-source="${icon.source}"${icon.abstract ? ' data-abstract="true"' : ""}${symbols}>${use(icon, 24)}<span class="ip-tile__name">${icon.name}</span>${icon.source === "custom" ? '<span class="ip-tag">Custom</span>' : ""}</a></li>`;
  };
  const custom = icons.filter((i) => i.source === "custom");
  const lucide = icons.filter((i) => i.source !== "custom");
  const categories = Object.entries(
    icons.reduce((m, i) => ((m[i.category] = (m[i.category] || 0) + 1), m), {}),
  ).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const total = icons.length;
  const shelf = (id, title, note, list) =>
    `<section class="ip-shelf" id="${id}" aria-labelledby="${id}-title">
<header><h2 id="${id}-title">${title} <span class="ip-shelf__n">${list.length}</span></h2><p>${note}</p></header>
<ul class="ip-grid">
${list.map(tile).join("\n")}
</ul>
</section>`;
  const label = (id) => esc(categoryLabel(id.replace(/-/g, " ")));
  const chip = (value, text, n, pressed = false) =>
    `<button type="button" class="ip-chip" data-category="${value}" aria-pressed="${pressed}">${text} <span class="ip-chip__n">${n}</span></button>`;
  const radio = (value, text, n, checked = false) =>
    `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-source" value="${value}"${checked ? " checked" : ""} /><span class="u-segmented__label">${text} <span class="ip-chip__n ip-source__n">${n}</span></span></label>`;
  const closeIcon = `<svg class="u-icon u-icon--20" aria-hidden="true"><use href="icons.svg#u-icon-x"/></svg>`;
  const copyButton = (target, what, hidden) =>
    `<button type="button" class="u-button u-button--quiet" data-copy-target="${target}" data-copy-what="${what}"${hidden ? " hidden" : ""}><span class="ip-copy__label">Copy</span></button>`;
  return `<!doctype html>
<html lang="en" class="u-root" data-u-brand="uniform">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Icons - Uniform Design</title>
<meta name="description" content="${total} icons for property, listing and app interfaces: search, copy the snippet, check the license." />
<link rel="stylesheet" href="design.css" />
<link rel="stylesheet" href="uniform.css" />
<link rel="stylesheet" href="icons-page.css" />
<script src="icons-theme.js"></script>
<script src="icons-page.js" defer></script>
</head>
<body class="u-root">
<a class="u-skip" href="#main">Skip to content</a>
<header class="u-shell-header">
<a href="../" class="s-brand" aria-label="Uniform Design components" title="Components"><img class="s-logo s-logo--dark" src="svg/uniform-wordmark-on-dark.svg" alt="Uniform Design" width="124" height="27" /><img class="s-logo s-logo--light" src="svg/uniform-wordmark-color.svg" alt="Uniform Design" width="124" height="27" /></a>
<span class="u-tag s-version">v${pkg.version}</span>
<span class="u-shell-header__actions">
<nav class="s-pages" aria-label="Site navigation"><a class="u-icon-button" href="../playground/" aria-label="Playground" title="Playground">${WORKSPACE_MARK}</a></nav>
<button type="button" class="u-icon-button s-theme" id="s-theme" aria-label="Switch to light theme" title="Switch to light theme" hidden><span class="s-theme-icon" aria-hidden="true"></span></button>
<a class="u-icon-button" href="${GITHUB}" aria-label="GitHub" title="GitHub">${GITHUB_MARK}</a>
</span>
</header>
<main id="main" class="u-shell-layout ip-main">
<nav class="u-breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="../">Docs</a></li><li><a aria-current="page">Icons</a></li></ol></nav>
<h1 class="ip-title">Icons</h1>
<p class="ip-lede">${total} icons in one sprite: ${custom.length} drawn for real estate and ${lucide.length} from Lucide. Search, pick one, copy the snippet.</p>

<section class="ip-use" id="use" data-copy-scope aria-labelledby="use-title">
<h2 id="use-title">Use an icon</h2>
<div class="ip-code"><pre tabindex="0"><code id="ip-quick">&lt;svg class="u-icon" aria-hidden="true"&gt;&lt;use href="icons.svg#u-icon-house"/&gt;&lt;/svg&gt;</code></pre>${copyButton("ip-quick", "the snippet", true)}</div>
<p>An icon next to text is decorative: keep <code>aria-hidden="true"</code>. An abstract icon used alone needs a name, <code>role="img"</code> with an <code>aria-label</code>; its panel suggests one.</p>
<span class="u-sr" role="status"></span>
</section>

<div class="ip-toolbar" id="ip-toolbar" hidden>
<div class="ip-search-row">
<form class="u-search" id="ip-search" role="search">
<label class="u-sr" for="ip-q">Search icons</label>
<svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="icons.svg#u-icon-search"/></svg>
<input class="u-search__input" id="ip-q" type="search" placeholder="Search ${total} icons: bed, HOA, open house" autocomplete="off" aria-keyshortcuts="/" />
<button class="u-icon-button u-search__clear" id="ip-clear" type="button" aria-label="Clear search" hidden>${closeIcon}</button>
</form>
<p class="ip-count" id="ip-count" role="status" aria-live="polite">${total} of ${total} icons</p>
</div>
<div class="ip-filters">
<fieldset class="u-segmented ip-source"><legend class="u-sr">Source</legend>
<div class="u-segmented__track">
${radio("all", "All", total, true)}
${radio("custom", SOURCES.custom, custom.length)}
${radio("lucide", SOURCES.lucide, lucide.length)}
</div>
</fieldset>
<div class="ip-chips" role="group" aria-label="Category">
${chip("all", "All", total, true)}
${categories.map(([id, n]) => chip(id, label(id), n)).join("\n")}
</div>
</div>
</div>

<div id="ip-results">
${shelf("custom", SOURCES.custom, `Drawn for property and listings, each with its own 16, 20 and 24 drawing. License: ${customLicense}.`, custom)}
${shelf("lucide", SOURCES.lucide, `General interface icons, one drawing at every size. License: ${lucideLicense}.`, lucide)}
</div>
<div class="ip-empty" id="ip-empty" hidden>
<p><strong>No icons match "<span id="ip-empty-q"></span>".</strong> Try a nearby term:</p>
<div class="ip-chips"></div>
</div>

<footer class="ip-license" aria-label="Licenses">
<p>Lucide icons: <a href="vendor/lucide/LICENSE.txt">ISC</a>. Uniform glyphs: <a href="${GITHUB}/blob/main/NOTICE">${customLicense}</a> (NOTICE). Brand marks: see <a href="${GITHUB}/blob/main/LICENSE-BRAND">LICENSE-BRAND</a>.</p>
</footer>
</main>

<dialog id="ip-detail" class="u-dialog ip-detail" aria-labelledby="ip-detail-title" data-copy-scope data-custom-license="${customLicense}" data-lucide-license="${lucideLicense}">
<header class="u-overlay__header">
<h2 class="u-overlay__title" id="ip-detail-title"></h2>
<button type="button" class="u-icon-button u-overlay__close" data-close aria-label="Close">${closeIcon}</button>
</header>
<p class="ip-detail__meta" id="ip-detail-meta"></p>
<div class="ip-sizes" id="ip-sizes"></div>
<section class="ip-context" aria-labelledby="ip-context-title">
<h3 id="ip-context-title">In context<span>Example data</span></h3>
<div class="ip-context__card"><ul class="u-card__facts"><li class="ip-context__lead"></li><li>2 <abbr title="bathrooms">ba</abbr></li><li>1,850 sq ft</li></ul></div>
</section>
<fieldset class="u-segmented"><legend>Snippet size</legend>
<div class="u-segmented__track">
<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-size" value="16" /><span class="u-segmented__label">16</span></label>
<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-size" value="20" /><span class="u-segmented__label">20</span></label>
<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-size" value="24" checked /><span class="u-segmented__label">24</span></label>
</div>
</fieldset>
<p class="ip-note" id="ip-size-note"></p>
<div class="ip-block"><h3>Sprite</h3>
<div class="ip-code"><pre tabindex="0"><code id="ip-sprite"></code></pre>${copyButton("ip-sprite", "the sprite snippet", false)}</div></div>
<p class="ip-note" id="ip-label-note" hidden>Abstract icon: label it when it stands alone. Suggested label: <strong id="ip-label"></strong>.</p>
<div class="ip-block"><h3>Inline SVG</h3>
<div class="ip-code"><pre tabindex="0"><code id="ip-inline"></code></pre>${copyButton("ip-inline", "the inline SVG", false)}</div></div>
<p class="ip-note" id="ip-source"></p>
<span class="u-sr" id="ip-copy-status" role="status"></span>
</dialog>
</body>
</html>
`;
}
