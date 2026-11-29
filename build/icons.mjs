// Icons: the vendored Lucide set plus the custom real estate glyphs, built into dist/icons.svg (one symbol per
// icon), dist/icons/<name>.svg, dist/icons.json and the dist/icons.html reference page. See docs/icons.md for
// the construction spec the custom drawings are held to.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ICON_EXAMPLES } from "./icon-examples.mjs";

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

// The icon browser (the docs site's /icons/ page, written by build/site.mjs). The grid and names are plain links to
// each icon's file, so the page works without a script; site/icons-page.js adds search, filters, the detail panel
// and copy. The docs site supplies its own header, head and footer, so nothing of the docs chrome is copied
// into dist/. `shell` is { root, head, header, footer }: root is the path from the page to the site root.
const ROOT = new URL("..", import.meta.url).pathname;
const readRoot = (path) => readFileSync(join(ROOT, path), "utf8");
const categoryLabel = (id) => sentence(id);
const SOURCES = { custom: "Uniform custom", lucide: "Lucide" };
const GITHUB = "https://github.com/UniformChicago/design";
export const BROWSER_URL = "https://design.uniformrealestate.com/icons/";

export function browserPage(icons, pkg, shell) {
  const sprite = `${shell.root}dist/icons.svg`;
  const files = `${shell.root}dist/icons/`;
  const notice = readRoot("NOTICE");
  if (!/custom glyphs[\s\S]*?are Apache-2\.0/.test(notice))
    throw new Error("NOTICE no longer states the custom glyph license");
  const customLicense = "Apache-2.0";
  const lucideLicense = "ISC";
  const use = (icon, size) =>
    `<svg class="u-icon u-icon--${size}" aria-hidden="true"><use href="${sprite}#${symbolId(icon.name, icon.optical ? size : 24)}"/></svg>`;
  const tile = (icon) => {
    const example = ICON_EXAMPLES[icon.name];
    if (!example) throw new Error(`Missing usage example for icon: ${icon.name}`);
    const symbols = SIZES.map((s) => ` data-s${s}="${symbolId(icon.name, icon.optical ? s : 24)}"`).join("");
    return `<li><a class="ip-tile" href="${files}${icon.name}.svg" title="${esc(icon.name)}" data-icon="${icon.name}" data-example-kind="${example.kind}" data-example-label="${esc(example.label)}" data-label="${esc(icon.label)}" data-keywords="${esc(icon.keywords.join(", "))}" data-category="${icon.category}" data-category-label="${esc(categoryLabel(icon.category.replace(/-/g, " ")))}" data-source="${icon.source}"${icon.abstract ? ' data-abstract="true"' : ""}${symbols}><span class="ip-tile__glyph">${use(icon, 24)}</span><span class="ip-tile__name">${esc(icon.label)}</span></a></li>`;
  };
  const custom = icons.filter((i) => i.source === "custom");
  const lucide = icons.filter((i) => i.source !== "custom");
  const categories = Object.entries(
    icons.reduce((m, i) => ((m[i.category] = (m[i.category] || 0) + 1), m), {}),
  ).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const total = icons.length;
  const shelf = (id, title, note, list) =>
    `<section class="ip-shelf u-stack" id="${id}" aria-labelledby="${id}-title">
<header><h2 id="${id}-title">${title} <span class="ip-shelf__n">${list.length}</span></h2><p>${note}</p></header>
<ul class="ip-grid u-grid">
${list.map(tile).join("\n")}
</ul>
</section>`;
  const label = (id) => esc(categoryLabel(id.replace(/-/g, " ")));
  const chip = (value, text, n, pressed = false) =>
    `<button type="button" class="ip-chip" data-category="${value}" aria-pressed="${pressed}">${text} <span class="ip-chip__n">${n}</span></button>`;
  const radio = (value, text, n, checked = false) =>
    `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-source" value="${value}"${checked ? " checked" : ""} /><span class="u-segmented__label">${text} <span class="ip-chip__n ip-source__n u-sr">${n}</span></span></label>`;
  const closeIcon = `<svg class="u-icon u-icon--20" aria-hidden="true"><use href="${sprite}#u-icon-x"/></svg>`;
  const copyButton = (target, what, hidden, labelText = "Copy", primary = false) =>
    `<button type="button" class="u-button${primary ? "" : " u-button--quiet"} ip-copy" data-copy-target="${target}" data-copy-what="${what}" data-copy-initial="${labelText}"${hidden ? " hidden" : ""}><span class="ip-copy__label u-code-block__copy-label">${labelText}</span></button>`;
  return `<!doctype html>
<html lang="en" data-u-brand="uniform">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Icons - Uniform Design</title>
<meta name="description" content="${total} icons for property, listing and app interfaces: search, copy the snippet, check the license." />
${shell.head}
</head>
<body class="u-root">
<a class="u-skip" href="#main">Skip to content</a>
${shell.header}
<main id="main" class="u-shell-layout ip-main" data-sprite="${sprite}" data-files="${files}">
<h1 class="ip-title u-page-title">Icons<span class="u-dot" aria-hidden="true"></span></h1>
<p class="ip-lede">Property glyphs and interface essentials. Inspect, compare and copy SVG.</p>



<div class="ip-toolbar" id="ip-toolbar" inert>
<div class="ip-search-row">
<form class="u-search" id="ip-search" role="search">
<label class="u-sr" for="ip-q">Search icons</label>
<svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="${sprite}#u-icon-search"/></svg>
<input class="u-search__input" id="ip-q" type="search" placeholder="Search icons" autocomplete="off" aria-keyshortcuts="/" />
<button class="u-icon-button u-search__clear" id="ip-clear" type="button" aria-label="Clear search" hidden>${closeIcon}</button>
</form>
<fieldset class="u-segmented ip-source u-overflow"><legend class="u-sr">Source</legend>
<div class="u-segmented__track u-overflow__content">
${radio("all", "All", total, true)}
${radio("custom", "Custom", custom.length)}
${radio("lucide", SOURCES.lucide, lucide.length)}
</div>
</fieldset>
<p class="ip-count" id="ip-count" role="status" aria-live="polite">${total} of ${total} icons</p>
</div>
<div class="ip-filters">

<div class="ip-chips u-overflow u-overflow--row" role="group" aria-label="Category">
${chip("all", "All", total, true)}
${categories.map(([id, n]) => chip(id, label(id), n)).join("\n")}
</div>

</div>
</div>

<div class="ip-browser" id="ip-browser">
<section class="ip-inspector" id="ip-inspector" aria-label="Icon preview">
<p class="ip-preview-empty" id="ip-preview-empty">Browse the icons below.</p>
<section id="ip-detail" class="ip-detail" hidden data-copy-scope data-custom-license="${customLicense}" data-lucide-license="${lucideLicense}">
<header class="ip-detail__header">
<div class="ip-identity">
<div class="ip-detail__glyph" aria-hidden="true"><div class="ip-specimen__glyph" id="ip-specimen-glyph"></div></div>
<div class="ip-identity__text"><h2 class="u-overlay__title" id="ip-detail-title"></h2><p class="ip-detail__meta" id="ip-detail-meta"></p></div>
</div>
<button type="button" class="u-icon-button" data-close aria-label="Clear selection">${closeIcon}</button>
</header>
<div class="ip-workbench"><fieldset class="u-segmented u-segmented--block ip-size-picker">
<legend>Size (px)</legend>
<div class="u-segmented__track ip-sizes" id="ip-sizes">
${[16, 20, 24].map((size) => `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="ip-size" aria-label="${size}px" value="${size}"${size === 24 ? " checked" : ""} /><span class="u-segmented__label"><span class="ip-size-glyph" data-size="${size}" aria-hidden="true"></span><span>${size}</span></span></label>`).join("\n")}
</div>
</fieldset><section class="ip-context" id="ip-context" aria-labelledby="ip-context-title">
<h3 id="ip-context-title">Example</h3>
<div class="ip-context-preview" id="ip-context-preview" role="img" aria-label="Usage example">
<div class="ip-context-sample" id="ip-context-sample" inert aria-hidden="true"></div>
</div>
</section><div class="ip-snippet-actions">
${copyButton("ip-inline", "the SVG", false, "Copy SVG", true)}
</div></div>
<div class="ip-detail__bottom"><details class="ip-markup" id="ip-markup">
<summary>View code</summary><div class="ip-code-content" role="region" aria-label="Icon source"><div class="ip-code-header"><h3>SVG code</h3><button class="u-icon-button" type="button" id="ip-close-code" aria-label="Close code">${closeIcon}</button></div>
<section class="ip-snippet u-code-block u-code-block--wrap" aria-labelledby="ip-sprite-title">
<div class="ip-snippet__bar u-code-block__bar"><h3 class="ip-snippet__title" id="ip-sprite-title">Sprite</h3>
${copyButton("ip-sprite", "the sprite snippet", false, "Copy sprite")}</div>
<p class="ip-note ip-snippet__help u-code-block__caption">Load the kit stylesheet and place icons.svg beside your page, or adjust the sprite path.</p>
<pre tabindex="0" aria-label="Sprite snippet"><code id="ip-sprite"></code></pre>
</section>
<section class="ip-snippet u-code-block u-code-block--wrap" aria-labelledby="ip-inline-title">
<h3 class="ip-snippet__bar u-code-block__bar" id="ip-inline-title">Inline SVG</h3>
<p class="ip-note ip-snippet__help u-code-block__caption" id="ip-label-note">Standalone SVG includes its name. Beside visible text, use aria-hidden="true" and remove role and aria-label.</p>
<pre tabindex="0" aria-label="Inline SVG"><code id="ip-inline"></code></pre>
</section>
</div></details><p class="ip-note" id="ip-source"></p><div class="ip-detail-nav">
<button class="u-icon-button" type="button" id="ip-previous" aria-label="Previous icon"><svg class="u-icon u-icon--20" aria-hidden="true"><use href="${sprite}#u-icon-chevron-left"/></svg></button>
<p id="ip-position" class="ip-position" role="status"></p>
<button class="u-icon-button" type="button" id="ip-next" aria-label="Next icon"><svg class="u-icon u-icon--20" aria-hidden="true"><use href="${sprite}#u-icon-chevron-right"/></svg></button>
</div></div><div class="ip-recovery"><p class="ip-note" id="ip-inline-status" aria-live="polite"></p><div class="ip-load-recovery" id="ip-inline-recovery" hidden>
<button type="button" class="u-button u-button--quiet" id="ip-inline-retry">Retry SVG</button>
<a id="ip-file">Open SVG file</a>
</div></div><span class="u-sr" id="ip-copy-status" role="status"></span>
</section>
</section>
<div class="ip-catalog">
<div id="ip-results">
${shelf("custom", SOURCES.custom, `Optical property glyphs and shared status markers. <span class="ip-shelf__license">License: ${customLicense}.</span>`, custom)}
${shelf("lucide", SOURCES.lucide, `General interface icons, one drawing at every size. <span class="ip-shelf__license">License: ${lucideLicense}.</span>`, lucide)}
</div>
<div class="ip-empty" id="ip-empty" hidden>
<p><strong id="ip-empty-message"></strong></p>
<p>Try another term or reset the search and filters.</p>
<div class="ip-chips u-cluster"></div>
<button type="button" class="u-button u-button--quiet" id="ip-reset">Reset search and filters</button>
</div>

</div>

</div>
<footer class="ip-license" aria-label="Licenses">
<p>Lucide icons: <a href="${shell.root}dist/vendor/lucide/LICENSE.txt">ISC</a>. Uniform glyphs: <a href="${GITHUB}/blob/main/NOTICE">${customLicense}</a> (NOTICE). Brand marks: see <a href="${GITHUB}/blob/main/LICENSE-BRAND">LICENSE-BRAND</a>.</p>
</footer>
</main>
${shell.footer}


</body>
</html>
`;
}

// dist/icons.html: a small reference with no script and no dependency beyond the kit's stylesheet: every icon
// as a link to its file, by name. The docs site has the searchable browser (BROWSER_URL).
export function referencePage(icons, pkg) {
  const use = (icon) =>
    `<svg class="u-icon u-icon--24" aria-hidden="true"><use href="icons.svg#${symbolId(icon.name, 24)}"/></svg>`;
  const items = icons
    .map(
      (icon) =>
        `<li><a href="icons/${icon.name}.svg" data-icon="${icon.name}">${use(icon)}<code>${icon.name}</code></a></li>`,
    )
    .join("\n");
  return `<!doctype html>
<html lang="en" class="u-root">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Uniform icons</title>
<link rel="stylesheet" href="design.css" />
</head>
<body class="u-root">
<main class="u-center u-stack">
<h1 class="u-title u-page-title">Icons<span class="u-dot" aria-hidden="true"></span></h1>
<p>${icons.length} icons in ${pkg.name} ${pkg.version}. To search, filter and copy snippets, use the <a href="${BROWSER_URL}">icon browser</a>.</p>
<ul class="u-cluster">
${items}
</ul>
</main>
</body>
</html>
`;
}
