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

// dist/icons.html: every icon at 16, 20 and 24 from the built sprite, on the kit's own stylesheet.
export function referencePage(icons, pkg) {
  const use = (icon, size) =>
    `<svg class="u-icon u-icon--${size}" aria-hidden="true"><use href="icons.svg#${symbolId(icon.name, icon.optical ? size : 24)}"/></svg>`;
  const rows = icons
    .map(
      (icon) =>
        `<tr data-icon="${icon.name}"><th scope="row"><code>${icon.name}</code></th><td>${use(icon, 16)}</td><td>${use(icon, 20)}</td><td>${use(icon, 24)}</td><td>${icon.source}</td><td>${icon.abstract ? "Yes" : "No"}</td><td>${esc(icon.keywords.join(", "))}</td></tr>`,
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
<h1 class="u-title">Icons</h1>
<p>${icons.length} icons from ${pkg.name} ${pkg.version}: Lucide and the custom real estate glyphs, at 16, 20 and 24. Generated by build/icons.mjs; see docs/icons.md. An abstract icon needs a visible or accessible label.</p>
<div class="u-table" tabindex="0" role="region" aria-label="All icons">
<table id="icon-list">
<caption>All icons</caption>
<thead><tr><th scope="col">Name</th><th scope="col">16</th><th scope="col">20</th><th scope="col">24</th><th scope="col">Source</th><th scope="col">Abstract</th><th scope="col">Keywords</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>
</main>
</body>
</html>
`;
}
