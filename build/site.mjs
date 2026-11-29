#!/usr/bin/env node
import { exampleMarkup } from "./example-assets.mjs";
// Builds the docs site (design.uniformrealestate.com) into _site/ from site/:
//   <!--code:LANG ... -->   a highlighted code block with a copy button
//   <!--example:NAME-->     site/examples/NAME.html rendered live, then shown as code
//   <!--colors--> etc.      token demos generated from tokens/ (the role registry and base tokens)
// Highlighting happens here, at build time: no highlighter library ships to the browser.
// Plus the gallery and dist/. Run after `npm run build`.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { icon } from "../site/icons.js";
import { loadIcons, browserPage } from "./icons.mjs";
import { routes, examplePath, previewPath } from "./patterns.mjs";
import { publishPlaygroundExamples } from "./playground-examples.mjs";
import { propertyPages } from "./property-pages.mjs";
import { presets } from "../gallery/presets.js";
import {
  buildModels,
  referencesBySection,
  navTree,
  renderPage,
  renderIndex,
  searchIndex,
} from "./docs-pages.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(ROOT, "site");
const OUT = join(ROOT, "_site");
const SITE_URL = "https://design.uniformrealestate.com";
const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const base = JSON.parse(readFileSync(join(ROOT, "tokens/base.tokens.json"), "utf8"));
const registry = JSON.parse(readFileSync(join(ROOT, "tokens/registry.json"), "utf8"));
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const entries = (group) =>
  Object.entries(base[group])
    .filter(([k]) => !k.startsWith("$"))
    .map(([k, v]) => [k, { value: `${v.$value.value}${v.$value.unit}` }]);
const demoCss = [];

// --- Highlighting: each language is an ordered list of [pattern, class]. Text between
// matches is escaped as-is, so the output is always the exact source.
const LANGS = {
  html: [
    [/<!--[\s\S]*?-->/, "com"],
    [/<\/?[a-zA-Z][\w-]*|\/?>/, "tag"],
    [/"[^"]*"/, "str"],
  ],
  css: [
    [/\/\*[\s\S]*?\*\//, "com"],
    [/"[^"]*"/, "str"],
    [/--[\w-]+/, "var"],
    [/[\w-]+(?=\s*:)/, "kw"],
  ],
  js: [
    [/\/\/[^\n]*/, "com"],
    [/"[^"]*"|`[^`]*`/, "str"],
    [/\b(?:import|from|export|const|let|function|return|await|async)\b/, "kw"],
  ],
  sh: [
    [/(?<=^|\s)#[^\n]*/, "com"],
    [/"[^"]*"|'[^']*'/, "str"],
    [/^[\w-]+|(?<=\s)--?[\w-]+/m, "kw"],
  ],
};
function highlight(code, lang) {
  const rules = LANGS[lang];
  if (!rules) throw new Error(`no highlighter for ${lang}`);
  const re = new RegExp(rules.map(([r]) => `(${r.source})`).join("|"), "gm");
  let out = "",
    at = 0;
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(at, m.index));
    const cls = rules[m.slice(1).findIndex((g) => g !== undefined)][1];
    out += `<span class="s-tk-${cls}">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + esc(code.slice(at));
}
let codeId = 0;
const codeBlock = (code, lang) => {
  const isSingle = !code.includes("\n");
  const id = `code-${++codeId}`;
  if (isSingle) {
    return `<div class="s-code s-code--single u-code-block u-code-block--command"><div class="s-code-bar u-code-block__bar"><span>${lang}</span></div><pre tabindex="0" aria-label="${lang} code"><code id="${id}">${highlight(code, lang)}</code></pre><button type="button" class="s-copy" data-copy data-copy-from="${id}" aria-label="Copy code" title="Copy code" hidden>${icon("copy")}</button></div>`;
  }
  return `<div class="s-code u-code-block"><div class="s-code-bar u-code-block__bar"><span>${lang}</span><button type="button" class="s-copy" data-copy data-copy-from="${id}" aria-label="Copy code" title="Copy code" hidden>${icon("copy")}</button></div><pre tabindex="0" aria-label="${lang} code"><code id="${id}">${highlight(code, lang)}</code></pre></div>`;
};

// The HTML behind a demo: a closed "Show HTML" disclosure. The copy button sits beside the summary,
// outside the <details>, so it is visible and copies the whole source while the code is closed.
const exampleSource = (code) => {
  const id = `code-${++codeId}`;
  return `<div class="s-source"><details class="s-source__details"><summary>Show HTML</summary><div class="s-code u-code-block u-code-block--joined"><pre tabindex="0" aria-label="html code"><code id="${id}">${highlight(code, "html")}</code></pre></div></details><button type="button" class="s-copy s-source__copy" data-copy data-copy-from="${id}" aria-label="Copy HTML" title="Copy HTML" hidden>${icon("copy")}</button></div>`;
};

// --- Token demos. Swatches and bars are classes, never inline styles, so the page stays
// CSP-clean like every consumer.
const copyBtn = (text) =>
  `<button type="button" class="s-copy" data-copy="${esc(text)}" aria-label="Copy CSS variable ${esc(text)}" title="Copy CSS variable ${esc(text)}" hidden>${icon("copy")}</button>`;
// Every color role in the registry, drawn with its live variable, so the swatches follow the page's
// brand, mode and contrast.
const roles = Object.values(registry.roles).filter(
  (role) => role.category === "color" && role.type === "color",
);
// Color roles in five plain-language rows. Each chip is a swatch, a plain name and a copy control; the
// token name shows on hover and focus and is what copy gives. A role that carries text is drawn as text on
// its background, and docs.js fills in the contrast ratio from the live colors. Container and scrim roles sit
// behind an "Advanced roles" disclosure.
// [role, plain name, background it is shown on, what the ratio says]
const TEXT_ROLES = new Set([
  "on-surface",
  "on-surface-muted",
  "on-primary",
  "link",
  "brand",
  "on-inverse-surface",
]);
const COLOR_ROWS = [
  [
    "Page and text",
    [
      ["surface", "Page background"],
      ["surface-raised", "Panel and card background"],
      ["on-surface", "Body text", "surface", "on the page"],
      ["on-surface-muted", "Secondary text", "surface", "on the page"],
    ],
  ],
  [
    "Borders",
    [
      ["border", "Divider"],
      ["border-strong", "Control border", "surface", "on the page"],
      ["track", "Slider track", "surface", "on the page"],
    ],
  ],
  [
    "Actions and links",
    [
      ["primary", "Primary button"],
      ["on-primary", "Text on a primary button", "primary", "on the button"],
      ["link", "Link text", "surface", "on the page"],
      ["brand", "Brand accent", "surface", "on the page"],
      ["focus", "Focus ring", "surface", "on the page"],
    ],
  ],
  [
    "Status",
    [
      ["success", "Success", "surface", "on the page"],
      ["warning", "Warning", "surface", "on the page"],
      ["danger", "Error", "surface", "on the page"],
      ["info", "Information", "surface", "on the page"],
    ],
  ],
  [
    "Charts",
    [
      ["chart-1", "Series 1"],
      ["chart-2", "Series 2"],
      ["chart-3", "Series 3"],
      ["chart-4", "Series 4"],
      ["chart-5", "Series 5"],
      ["chart-6", "Series 6"],
      ["chart-7", "Series 7"],
      ["chart-8", "Series 8"],
      ["chart-other", "All other series"],
    ],
  ],
];
const COLOR_ADVANCED = [
  ["inverse-surface", "Tooltip background"],
  ["on-inverse-surface", "Tooltip text", "inverse-surface", "on the tooltip"],
  ["scrim", "Overlay scrim"],
  ["success-container", "Success wash"],
  ["warning-container", "Warning wash"],
  ["danger-container", "Error wash"],
  ["info-container", "Information wash"],
  ["neutral-container", "Neutral wash"],
];
const covered = new Set([...COLOR_ROWS.flatMap(([, r]) => r), ...COLOR_ADVANCED].map(([k]) => k));
for (const role of roles) {
  const k = role.css.slice("--u-color-".length);
  if (!covered.has(k)) throw new Error(`color role ${k} has no plain name in build/site.mjs`);
}
const chip = ([k, name, on, onLabel]) => {
  const role = roles.find((r) => r.css === `--u-color-${k}`);
  const text = TEXT_ROLES.has(k);
  demoCss.push(
    text
      ? `.s-sw--${k} {\n  background: var(--u-color-${on});\n  color: var(${role.css});\n}`
      : `.s-sw--${k} {\n  background: var(${role.css});\n}`,
  );
  const ratio = on
    ? `<span class="s-role__ratio" data-s-ratio="${text ? "text" : "page"}" data-s-on="${esc(onLabel)}"></span>`
    : "";
  return `<li class="s-role"><span class="s-role__sw s-sw--${k}" aria-hidden="true">${text ? "Aa" : ""}</span><span class="s-role__text"><span class="s-role__name">${name}</span>${ratio}</span><button type="button" class="s-copy" data-copy="var(${role.css})" aria-label="Copy ${role.css}" title="Copy ${role.css}" hidden>${icon("copy")}</button><code class="s-role__token" aria-hidden="true">${role.css}</code></li>`;
};
const colors = [
  ...COLOR_ROWS.map(
    ([title, items]) =>
      `<div class="s-roles"><h3 class="u-section-heading">${title}</h3><ul class="u-grid s-role-list">${items.map(chip).join("")}</ul></div>`,
  ),
  `<details class="s-advanced"><summary>Advanced roles</summary><ul class="u-grid s-role-list">${COLOR_ADVANCED.map(chip).join("")}</ul></details>`,
].join("\n");
// State layers, focus and glass: the tokens components use for interaction and materials.
const STATES = [
  "state.hover-layer",
  "state.pressed-layer",
  "state.hover-opacity",
  "state.pressed-opacity",
  "state.focus-width",
  "state.focus-offset",
  "glass.tint",
].map((path) => registry.roles[path]);
// Each token type gets a preview drawn with the live token, so every row shows what the value does:
//   layer   a translucent fill over a sample surface and a checkerboard (right half carries the layer)
//   opacity the state strength: primary at that opacity over the same sample
//   width   a line drawn at the token's thickness
//   offset  a control with a focus ring at the token's width and gap
//   tint    the glass tint over a colorful backdrop (right half carries the tint)
const sampleOver = (k, rule) => {
  demoCss.push(`.s-pv__over--${k} {\n  ${rule}\n}`);
  return `<span class="s-pv__base"></span><span class="s-pv__over s-pv__over--${k}"></span>`;
};
const preview = (role) => {
  const k = role.css.slice("--u-".length);
  if (role.variant === "layer")
    return `<div class="s-pv s-pv--checker" aria-hidden="true">${sampleOver(k, `background: var(${role.css});`)}</div>`;
  if (role.variant === "opacity")
    return `<div class="s-pv s-pv--checker" aria-hidden="true">${sampleOver(k, `background: var(--u-color-primary);\n  opacity: var(${role.css});`)}</div>`;
  if (role.variant === "width") {
    demoCss.push(`.s-pv__line--${k} {\n  height: var(${role.css});\n}`);
    return `<div class="s-pv" aria-hidden="true"><span class="s-pv__line s-pv__line--${k}"></span></div>`;
  }
  if (role.variant === "offset") {
    demoCss.push(`.s-pv__ring--${k} {\n  outline-offset: var(${role.css});\n}`);
    return `<div class="s-pv" aria-hidden="true"><span class="s-pv__ring s-pv__ring--${k}"></span></div>`;
  }
  if (role.type === "color")
    return `<div class="s-pv s-pv--photo" aria-hidden="true">${sampleOver(k, `background: color-mix(in srgb, var(${role.css}) calc(var(--u-glass-tint-alpha-glass) * 100%), transparent);`).replace('<span class="s-pv__base"></span>', "")}</div>`;
  throw new Error(`no token preview for ${role.css}`);
};
const semantic = STATES.map(
  (role) =>
    `<tr>\n    <td>${preview(role)}</td>\n    <td><div class="s-token-heading"><code>${role.css}</code>${copyBtn(`var(${role.css})`)}</div></td>\n    <td class="u-muted">${esc(role.description)}</td>\n  </tr>`,
);

const HEADER_SVG_GH = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>`;
const THEME_SVG_SYSTEM = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>`;
const THEME_SVG_LIGHT = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
const THEME_SVG_DARK = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>`;

// Site search (build/docs-pages.mjs builds its index; site/docs-search.js runs it). The form stays hidden until the
// script runs; the "All components" link is the same list as a plain page, and is always there.
let searchCount = 0;
const SEARCH_LABEL = {
  header: "Search documentation",
  sheet: "Search documentation from contents",
  page: "Search documentation on this page",
};
function searchForm(root, where) {
  const id = `s-q-${++searchCount}`;
  return `<form class="u-search s-search s-search--${where}" role="search" aria-label="${SEARCH_LABEL[where]}" data-s-search="${root}docs/search.json" action="${root}docs/" hidden><label class="u-sr" for="${id}">Search components, patterns and guides</label><svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="${root}dist/icons.svg#u-icon-search" /></svg><input class="u-search__input" id="${id}" type="search" placeholder="Search" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" aria-keyshortcuts="/" autocomplete="off" spellcheck="false" data-s-search-input /><ul class="s-results" id="${id}-list" role="listbox" aria-label="Results" hidden></ul><p class="u-sr" role="status" data-s-search-status></p></form>`;
}
const docsSearch = (root) => searchForm(root, "header");

function makeHeader(root, isPlayground, current = isPlayground ? "playground" : "docs") {
  const showSearch = current !== "starter";
  return `<header class="u-shell-header">
      <a href="${root}" class="s-brand" aria-label="Uniform Design components" title="Components"${current === "docs" ? ' aria-current="page"' : ""}
        ><img class="s-logo s-logo--dark" src="${root}dist/svg/uniform-wordmark-on-dark.svg" alt="Uniform Design" width="124" height="27" /><img class="s-logo s-logo--light" src="${root}dist/svg/uniform-wordmark-color.svg" alt="Uniform Design" width="124" height="27" /></a>
      <span class="u-tag s-version">v${version}</span>
      <span class="u-shell-header__actions">${showSearch ? docsSearch(root) : ""}

        <button type="button" class="u-icon-button s-theme" id="s-theme" aria-label="Theme: System. Switch to Light." title="Theme: System. Switch to Light." data-u-state="system"><span class="s-theme-icon s-theme-icon--system" aria-hidden="true">${THEME_SVG_SYSTEM}</span><span class="s-theme-icon s-theme-icon--light" aria-hidden="true">${THEME_SVG_LIGHT}</span><span class="s-theme-icon s-theme-icon--dark" aria-hidden="true">${THEME_SVG_DARK}</span></button>
        <a class="u-icon-button" href="https://github.com/UniformChicago/design" aria-label="GitHub" title="GitHub">${HEADER_SVG_GH}</a>
      </span>

    </header>`;
}

// Both exploration modes use one library, with full workflows remaining ordinary links.
function workspaceNav(root, current = "lab") {
  return `<p class="u-group-label">Playground</p><nav class="u-nav" aria-label="Playground library"><a href="${root}playground/"${current === "lab" ? ' aria-current="page"' : ""}>All starters</a>${routes.map((route) => `<a href="${root}playground/#${route.id}"${current === route.file ? ' aria-current="page"' : ""}>${route.title}</a>`).join("")}</nav>`;
}
function resourceFooter(root, here = "", element = "footer", limit = 4) {
  const pages = [
    ["theme/", "Theme builder", "paintbrush"],
    ["icons/", "Icons", "star"],
    ["agent/", "Agents", "message-square"],
    ["docs/", "Documentation", "book-open"],
    ["components/", "Components", "layout-grid"],
    ["playground/", "Playground", "layout-panel-left"],
  ];
  const start = pages.findIndex(([path]) => path === here) + 1;
  const rotation = [...pages.slice(start), ...pages.slice(0, start)]
    .filter(([path]) => path !== here)
    .slice(0, limit);
  const links = rotation
    .map(
      ([path, label, icon]) =>
        `<a class="s-resource" href="${root}${path}"><svg class="u-icon" aria-hidden="true"><use href="${root}dist/icons.svg#u-icon-${icon}" /></svg><span>${label}</span><svg class="u-icon s-resource__arrow" aria-hidden="true"><use href="${root}dist/icons.svg#u-icon-arrow-up-right" /></svg></a>`,
    )
    .join("");
  return `<${element} class="s-resource-footer u-shell-layout u-cluster" aria-label="Developer resources">${links}<a class="s-top" href="#main" aria-label="Back to top" title="Back to top"><svg class="u-icon" aria-hidden="true"><use href="${root}dist/icons.svg#u-icon-arrow-up" /></svg></a></${element}>`;
}

// Shared <head> additions: preload exactly one face (400, latin), the one nearly every page paints with.
// The other weights load on demand behind metric-matched fallbacks (see build/type.mjs), so they cost no
// layout shift; preloading more would compete with the page's own critical requests.
const PRELOAD_FONTS = ["public-sans-latin-400-normal"];
// Also: Chrome prerenders the other page (docs <-> Playground) as soon as a tap or hover starts, so the
// header link opens instantly; other browsers get a cache warm-up from shell.js instead.
const headExtras = (root, other, speculation = true) =>
  [
    `<link rel="help" href="${root}agent/" title="Agents" />`,
    `<link rel="alternate" type="application/json" href="${root}dist/catalog.json" title="Uniform design catalog" />`,
    ...PRELOAD_FONTS.map(
      (f) =>
        `<link rel="preload" href="${root}dist/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin />`,
    ),
    ...(speculation
      ? [
          `<script type="speculationrules">${JSON.stringify({ prerender: [{ urls: [other], eagerness: "moderate" }] })}</script>`,
        ]
      : []),
  ].join("\n    ") + "\n  </head>";

const fonts = [
  ["sans", "Public Sans", "Body text and headings · 400, 600, 700"],
  ["mono", "IBM Plex Mono", "Labels and code · 500"],
].map(([f, name, use]) => {
  demoCss.push(`.s-aa--${f} {\n  font-family: var(--u-font-${f});\n}`);
  return `<li><span class="s-aa s-aa--${f}" aria-hidden="true">Aa</span><p class="u-heading">${name}</p><p class="u-meta">${use}</p></li>`;
});
// One horizontal scale: a square per step, drawn at its real size, with its name on hover.
const space = entries("space").map(([k, v]) => {
  demoCss.push(`.s-sq--${k} {\n  width: var(--u-space-${k});\n  height: var(--u-space-${k});\n}`);
  return `<li><span class="s-sq s-sq--${k}" aria-hidden="true"></span><span class="s-tip">space ${k} · ${esc(v.value)}</span></li>`;
});
// Brand marks: one card per mark with a light/dark toggle (pure CSS: the checked radio picks the preview)
// and one "Download all" zip of every file shown.
const svgs = readdirSync(join(ROOT, "dist/svg"));
const MARKS = [
  ["wordmark", "Wordmark"],
  ["real-estate", "Real estate"],
  ["icon", "Symbol"],
].filter(([m]) => svgs.includes(`uniform-${m}-color.svg`) && svgs.includes(`uniform-${m}-on-dark.svg`));
const markFiles = MARKS.flatMap(([m]) => [`uniform-${m}-color.svg`, `uniform-${m}-on-dark.svg`]);
const marks = MARKS.map(([m, label]) => {
  const [light, dark] = [`uniform-${m}-color.svg`, `uniform-${m}-on-dark.svg`];
  const opt = (value, text, checked) =>
    `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="mark-${m}" value="${value}"${checked ? " checked" : ""} /><span class="u-segmented__label">${text}</span></label>`;
  return `<li class="s-mark"><fieldset class="u-segmented"><legend class="u-sr">Background for ${label}</legend><div class="u-segmented__track">${opt("light", "Light", true)}${opt("dark", "Dark", false)}</div></fieldset><div class="s-mark__preview s-mark__preview--light" data-u-theme="light"><img src="dist/svg/${light}" alt="${label} on a light background" width="200" height="56" /></div><div class="s-mark__preview s-mark__preview--dark" data-u-theme="dark"><img src="dist/svg/${dark}" alt="${label} on a dark background" width="200" height="56" /></div><p class="s-mark__info"><strong>${label}</strong><span><a href="dist/svg/${light}" download>Light SVG</a> <a href="dist/svg/${dark}" download>Dark SVG</a></span></p></li>`;
});

// A stored (uncompressed) zip, so "Download all" needs no library.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const zip = (files) => {
  const local = [];
  const central = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBuf = Buffer.from(name);
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBuf.length, 28);
    entry.writeUInt32LE(offset, 42);
    local.push(head, nameBuf, data);
    central.push(entry, nameBuf);
    offset += head.length + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralBuf, end]);
};

// --- Section data: every section of the docs home page. purpose, useWhen and useInstead are all
// required; the build fails when one is missing or when a section has no entry, so no section ships
// without them. The build renders each section from one template:
//   heading with a copy-link anchor, purpose, "Use when / Use instead", the live demo,
//   the HTML behind a closed "Show HTML" disclosure (copy stays visible), a back-to-top link.
const SECTIONS = {
  install: {
    group: "start",
    purpose: "Add the kit to a project from a pinned release.",
    useWhen: "you start a project or upgrade a pinned release",
    useInstead: "the CDN links in the Playground when you only want to try the kit",
  },
  usage: {
    group: "start",
    purpose: "Put the root class on the body and compose with native elements.",
    useWhen: "you wire your first page",
    useInstead: "the Playground when you only want to try the kit",
  },
  "start-theme": {
    group: "start",
    purpose: "Give the page your brand, in light and dark.",
    useWhen: "the default look is not your brand",
    useInstead: "your own variables only for values the kit has no token for",
  },
  color: {
    group: "foundations",
    purpose: "Color roles generated for every brand, mode and contrast level.",
    useWhen: "you need a color for text, a surface, a border or a status",
    useInstead: "the theme builder when you make a brand of your own",
  },
  theme: {
    group: "foundations",
    purpose: "Interaction states and glass come from shared state layers.",
    useWhen: "you style a control of your own and want hover, press and focus to match the kit",
    useInstead: "a component class when the kit already has the control",
  },
  type: {
    group: "foundations",
    purpose: "Two self-hosted font families, with no font CDN.",
    useWhen: "you set text in your own components",
    useInstead: "the typography classes when a heading, lede or label already exists",
  },
  spacing: {
    group: "foundations",
    purpose: "Spacing and shared smooth corners.",
    useWhen: "you space or round something of your own",
    useInstead: "a component's own layout when one already arranges the content",
  },
  assets: {
    group: "foundations",
    purpose: "Brand marks and fonts as files.",
    useWhen: "you place the logo or load fonts yourself",
    useInstead: "the brand dot element for the dot in a title",
  },
  typography: {
    group: "components",
    purpose: "Titles, ledes, labels and code, with the brand dot as its own element.",
    useWhen: "you set page or panel text",
    useInstead: "a plain paragraph for body copy, which needs no class",
  },
  buttons: {
    group: "components",
    purpose: "Anchors for navigation and buttons for actions; the class only sets the look.",
    useWhen: "a person takes one clear action or moves to another page",
    useInstead: "a link in the text for secondary navigation",
  },
  tags: {
    group: "components",
    purpose: "Short status labels that stay meaningful without their color.",
    useWhen: "you label a state such as Active or Pending",
    useInstead: "a callout when the message needs a sentence",
  },
  panels: {
    group: "components",
    purpose: "A bordered surface that groups related content.",
    useWhen: "content belongs together and needs a visible edge",
    useInstead: "a plain section when spacing and a heading are enough",
  },
  callouts: {
    group: "components",
    purpose: "A short message set apart from the text around it.",
    useWhen: "a note, warning or result must not be missed",
    useInstead: "a toast to confirm an action that just happened",
  },
  facts: {
    group: "components",
    purpose: "Label and value pairs on a description list, inline or stacked.",
    useWhen: "you show a few details about one thing",
    useInstead: "a table when you compare many records",
  },
  tables: {
    group: "components",
    purpose: "Rows and columns, in a wrapper that scrolls on narrow screens.",
    useWhen: "people compare values across several records",
    useInstead: "facts for a single record",
  },
  forms: {
    group: "components",
    purpose: "Labeled fields with an error summary and number parsing in the page language.",
    useWhen: "you collect input from a person",
    useInstead: "a search field for a single query",
  },
  choices: {
    group: "components",
    purpose: "Segmented controls, checkboxes, radios and switches.",
    useWhen: "a person picks from a few options or turns a setting on or off",
    useInstead: "a select control when the list is long",
  },
  search: {
    group: "components",
    purpose: "A search field with a clear button, and a combobox that suggests as you type.",
    useWhen: "people look up an area, address or record",
    useInstead: "a select control when the options are few and fixed",
  },
  dates: {
    group: "components",
    purpose: "Native date inputs; a range keeps its end after its start.",
    useWhen: "a person picks a day or a span of days",
    useInstead: "a select control for a month or year only",
  },
  sliders: {
    group: "components",
    purpose: "Range inputs with a filled track.",
    useWhen: "an approximate value on a scale is enough",
    useInstead: "a number field when the exact value matters",
  },
  navigation: {
    group: "components",
    purpose: "A list of links that marks the current page.",
    useWhen: "people move between the pages of a site or app",
    useInstead: "tabs when the views share one page",
  },
  "header-nav": {
    group: "components",
    purpose: "A header navigation that folds into a menu button on narrow screens.",
    useWhen: "the top of every page lists its main destinations",
    useInstead: "side navigation for long lists",
  },
  tabs: {
    group: "components",
    purpose: "Panels switched by tabs, built from the panels' own headings.",
    useWhen: "related views share one page and one shows at a time",
    useInstead: "separate pages when each view needs its own link",
  },
  breadcrumbs: {
    group: "components",
    purpose: "The path back up through a page's parents; one back link in a narrow container.",
    useWhen: "pages sit several levels deep",
    useInstead: "navigation when the site has one level",
  },
  pagination: {
    group: "components",
    purpose: "Previous and next links, with page numbers on wide screens.",
    useWhen: "a long list is split across pages",
    useInstead: "a Load more button for short feeds",
  },
  sheet: {
    group: "components",
    purpose: "A bottom sheet on phones and a side drawer on wider screens.",
    useWhen: "a task or detail should open without leaving the page",
    useInstead: "a dialog when a person must decide before going on",
  },
  popover: {
    group: "components",
    purpose: "A popover opened from a button, and tooltips that describe a control.",
    useWhen: "a small extra panel or hint belongs next to its control",
    useInstead: "visible text when people need the words to act",
  },
  toast: {
    group: "components",
    purpose: "A short confirmation after an action, with Undo, where you choose in the window.",
    useWhen: "an action finished and can be undone",
    useInstead: "a callout when the message must stay on the page",
  },
  skeleton: {
    group: "components",
    purpose: "Placeholders in the shape of content that is loading.",
    useWhen: "content takes more than a moment to arrive",
    useInstead: "a progress bar when you know how far along it is",
  },
  empty: {
    group: "components",
    purpose: "A message for a list or page that has nothing to show yet.",
    useWhen: "there are no records, results or notifications",
    useInstead: "a callout for an error",
  },
  progress: {
    group: "components",
    purpose: "A progress bar and a checklist of steps.",
    useWhen: "a task has measurable steps or a known share complete",
    useInstead: "a skeleton when only the wait is unknown",
  },
  select: {
    group: "components",
    purpose: "Native select controls styled to match the kit.",
    useWhen: "a person picks one option from a longer list",
    useInstead: "choices when there are only a few options",
  },
  file: {
    group: "components",
    purpose: "A file upload field with the chosen files listed.",
    useWhen: "a person attaches documents or photos",
    useInstead: "a link to your own upload service for very large files",
  },
  dialog: {
    group: "components",
    purpose: "A modal dialog for a decision that cannot wait.",
    useWhen: "a person must confirm or cancel before going on",
    useInstead: "a sheet for a longer task, or a toast for a result",
  },
  "context-menu": {
    group: "components",
    purpose: "A menu of actions for one item, opened by right click or long press.",
    useWhen: "an item has several secondary actions",
    useInstead: "visible buttons for the main action",
  },
  charts: {
    group: "components",
    purpose: "SVG bars, stacked bars and sparklines drawn from data.",
    useWhen: "a trend or comparison reads faster as a picture",
    useInstead: "a table when people need exact values",
  },
  identity: {
    group: "components",
    purpose: "A person or company shown as an avatar with a name.",
    useWhen: "you show who an item belongs to",
    useInstead: "plain text when the name alone is enough",
  },
  property: {
    group: "components",
    purpose: "A listing card with photo, price and key facts.",
    useWhen: "you list homes or other properties people compare",
    useInstead: "facts for one property that is already open",
  },
  activity: {
    group: "components",
    purpose: "A timeline of events and a list of tasks.",
    useWhen: "people follow what happened or what is left to do",
    useInstead: "a table for records that need sorting",
  },
  maps: {
    group: "visualizations",
    purpose: "Interactive location maps with a list of results beside them.",
    useWhen: "where a listing is matters as much as what it is",
    useInstead: "a list alone when location does not matter",
  },
  gallery: {
    group: "visualizations",
    purpose: "Listing photos as a hero, a strip or grouped by room, opening in a viewer.",
    useWhen: "a listing has more than a few photos",
    useInstead: "a carousel when one photo at a time is enough",
  },
  carousel: {
    group: "visualizations",
    purpose: "One photo at a time on scroll snap, with previous and next buttons.",
    useWhen: "space is tight and photos are browsed in order",
    useInstead: "a gallery to show many photos at once",
  },
  hotspots: {
    group: "visualizations",
    purpose: "Numbered points on a floor or site plan, each opening its detail.",
    useWhen: "details belong to places on a plan",
    useInstead: "a list when the places do not need a drawing",
  },
  tour: {
    group: "visualizations",
    purpose: "A 3D tour behind your own poster; nothing loads until it starts.",
    useWhen: "a listing has a tour or walkthrough hosted elsewhere",
    useInstead: "a gallery when you have photos only",
  },
  panorama: {
    group: "visualizations",
    purpose: "Look around rooms in 360 degrees using self-hosted panoramas.",
    useWhen: "a room has an equirectangular image",
    useInstead: "a gallery for ordinary photos or a tour for a walkthrough",
  },
  releases: {
    group: "project",
    purpose: "How releases are published and verified.",
    useWhen: "you upgrade or audit the kit you installed",
    useInstead: "the changelog for what changed in one version",
  },
  licensing: {
    group: "project",
    purpose: "What the code, brand marks and fonts are licensed under.",
    useWhen: "you ship the kit or its marks in a product",
    useInstead: "your own legal advice for questions the license does not answer",
  },
};
const GROUPS = {
  foundations: {
    title: "Foundations",
    purpose: "Color, type, spacing and assets every component is built from.",
  },
  components: {
    title: "Components",
    purpose: "Plain CSS building blocks for pages and apps, each with a live demo.",
  },
  visualizations: {
    title: "Visualizations",
    purpose: "Maps, photos and plans for showing places and properties.",
  },
  project: { title: "Project", purpose: "Releases and licensing for the kit itself." },
};
for (const [id, s] of Object.entries(SECTIONS))
  for (const field of ["group", "purpose", "useWhen", "useInstead"])
    if (!s[field]?.trim()) throw new Error(`site section "${id}" needs a ${field}`);
const sectionCount = (group) => Object.values(SECTIONS).filter((s) => s.group === group).length;

// --- Findability: keywords per section (what a person types), the Components sub-groups, and the
// navigation built from them. The sidebar and the phone Contents sheet are the same list.
const KEYWORDS = {
  install: "npm, git, download, setup, add to project, pin version",
  usage: "first page, hello world, quick start, u-root, html, example page",
  "start-theme": "brand, theme builder, light, dark, colors, own brand",
  color: "palette, colors, text color, background, border, contrast, status colors, chart colors",
  theme: "hover, pressed, focus ring, state layer, glass, variables",
  type: "fonts, font, Public Sans, IBM Plex Mono, text size, weights",
  spacing: "space, gap, padding, margin, radius, rounded corners, scale",
  assets: "logo, brand mark, svg, download, wordmark, favicon, icon",
  typography: "title, heading, lede, eyebrow, price, tabular figures, text styles, listing header, brand dot",
  buttons: "button, action, call to action, primary, save, submit, link button, icon button, delete",
  tags: "status, badge, listing status, ledger, label, active, pending, sold, chip",
  panels: "panel, box, surface, group content, section, container",
  callouts: "callout, alert, notice, warning, banner, message, note",
  facts: "facts, details, description list, key value, bedrooms, baths, square feet, specs",
  tables: "table, grid, rows, columns, records, compare, deals, data",
  forms: "form, input, field, validation, error, offer, contact request, text field, textarea, submit",
  choices: "checkbox, radio, switch, toggle, segmented, option, filter, preference",
  search: "search, find, autocomplete, address, neighborhood, area, combobox, lookup",
  dates: "date, calendar, closing date, range, open house, day picker",
  sliders: "slider, range, price range, amount, down payment",
  navigation: "side nav, menu, links, sidebar, current page, wayfinding",
  "header-nav": "header, navbar, top menu, hamburger, main menu, mobile menu",
  tabs: "tabs, tabbed, views, overview, switch view, panels",
  breadcrumbs: "breadcrumb, path, back link, trail, hierarchy, parent",
  pagination: "pagination, pages, next, previous, page numbers, paging",
  sheet: "sheet, drawer, bottom sheet, side panel, filters, slide over, mobile panel",
  popover: "popover, tooltip, hint, help text, hover, info bubble",
  toast: "toast, snackbar, undo, confirmation, saved message, notification",
  skeleton: "skeleton, loading, placeholder, spinner, waiting, shimmer",
  empty: "empty state, no results, nothing yet, error state, failed to load, retry",
  progress: "progress, meter, steps, checklist, done, percent, stepper",
  select: "select, dropdown, picker, choose one, list of options",
  file: "file, upload, attach, document, pdf, photo upload",
  dialog: "dialog, modal, confirm, delete, are you sure, decision, popup",
  "context-menu": "context menu, right click, long press, more actions, menu of actions",
  charts: "chart, graph, bars, sparkline, trend, prices, activity, analytics, data visualization",
  identity: "avatar, person, agent, contact, name, user, company, profile",
  property: "listing card, property card, home, house, price, photo, listing, search result",
  activity: "timeline, activity, history, tasks, to do, events, checklist, log",
  maps: "map, location, pins, markers, results beside map, geography, neighborhood",
  gallery: "photos, gallery, images, viewer, rooms, listing photos, lightbox",
  carousel: "carousel, slider of photos, swipe, slideshow, photo strip",
  hotspots: "floor plan, plan, hotspots, site plan, rooms, numbered points",
  tour: "3D tour, walkthrough, virtual tour, video, embed, matterport",
  panorama: "360, panorama, rooms, spherical view, look around",
  releases: "release, version, changelog, verify download, checksum, upgrade, attestation",
  licensing: "license, apache, fonts license, brand use, legal, open source",
};
const SUBGROUPS = {
  Actions: ["buttons", "context-menu", "navigation", "header-nav", "tabs", "breadcrumbs", "pagination"],
  Display: [
    "typography",
    "tags",
    "panels",
    "callouts",
    "facts",
    "tables",
    "empty",
    "skeleton",
    "progress",
    "activity",
  ],
  Forms: ["forms", "choices", "search", "dates", "sliders", "select", "file"],
  Overlays: ["sheet", "popover", "toast", "dialog"],
  Media: ["identity", "property", "charts"],
};
const subOf = (id) => Object.entries(SUBGROUPS).find(([, ids]) => ids.includes(id))?.[0];
for (const id of Object.keys(SECTIONS)) {
  if (!KEYWORDS[id]) throw new Error(`site section "${id}" needs keywords`);
  if (SECTIONS[id].group === "components" && !subOf(id))
    throw new Error(`site section "${id}" needs a sub-group`);
}
// --- Reference pages: one model per catalog entry (the build throws when an entry lacks a field).
const catalog = JSON.parse(readFileSync(join(ROOT, "dist/catalog.json"), "utf8"));
const cdn = JSON.parse(readFileSync(join(ROOT, "dist/cdn.json"), "utf8"));
const docModels = buildModels(catalog, { sections: SECTIONS, keywords: KEYWORDS, subOf });
const docTree = navTree(docModels);
const docRefs = referencesBySection(docModels);
const NAV_GROUPS = [
  ["start", "Start"],
  ["foundations", "Foundations"],
  ["components", "Components"],
  ["visualizations", "Visualizations"],
  ["project", "Project"],
];
// The navigation, from the sections in page order. Each item carries its search words.
const navItem = ({ id, title }, href = `#${id}`) =>
  `<li data-s-keys="${esc(`${title} ${KEYWORDS[id]}`.toLowerCase())}"><a href="${href}">${title}</a></li>`;
// One flat level of named groups: the component sub-groups sit beside Foundations, each under a
// quiet group label, so the sidebar has no indented third tier.
const navGroup = (label, items) =>
  `<div class="s-navgroup"><p class="u-group-label s-group">${label}</p><ul class="u-nav">${items.join("")}</ul></div>`;
const referenceGroup = `<div class="s-navgroup"><p class="u-group-label s-group">Reference</p><ul class="u-nav"><li data-s-keys="reference all components patterns pages every page full reference"><a href="docs/">All components and patterns</a></li></ul></div>`;
// The components page: every group but Start (which stays on the home page).
const buildNav = (order) => {
  const groups = NAV_GROUPS.flatMap(([key, label]) => {
    const own = order.filter((o) => SECTIONS[o.id].group === key);
    if (!own.length) return [];
    if (key === "components")
      return Object.keys(SUBGROUPS).map((sub) =>
        navGroup(
          sub,
          own.filter((o) => subOf(o.id) === sub).map((o) => navItem(o)),
        ),
      );
    return [
      navGroup(
        label,
        own.map((o) => navItem(o)),
      ),
    ];
  });
  groups.push(referenceGroup);
  return groups.join("");
};
// The home page: its own Start sections, then the way to the components page.
const buildHomeNav = (order) =>
  [
    navGroup(
      "Start",
      order.map((o) => navItem(o)),
    ),
    navGroup("Components", [
      `<li data-s-keys="components all browse every component reference foundations visualizations"><a href="components/">Browse all components</a></li>`,
    ]),
    referenceGroup,
  ].join("");

// "Full reference →" under a section's heading: the generated page(s) behind it.
const homeSections = [];
const renderedIds = new Set();
const fullReference = (id) => {
  const pages = docRefs.get(id);
  if (!pages) return "";
  const links = pages.map(
    (m) => `<a href="docs/${m.id}/">${pages.length === 1 ? "Full reference" : esc(m.title)} &rarr;</a>`,
  );
  return `<p class="s-ref">${pages.length > 1 ? "Full reference: " : ""}${links.join(" ")}</p>`;
};

// The section template, applied to every <section> of site/index.html.
const renderSections = (source, { nav, page, searchRoot }) => {
  const seen = renderedIds;
  const seenGroups = new Set();
  const order = [];
  const out = source.replace(
    /<section id="([\w-]+)" aria-labelledby="[\w-]+">\s*<h2 id="([\w-]+)" class="s-h2">([^<]*)<\/h2>([\s\S]*?)<\/section>/g,
    (_, id, hid, title, body) => {
      const s = SECTIONS[id];
      if (!s) throw new Error(`site/index.html: section "${id}" has no entry in the section data`);
      seen.add(id);
      order.push({ id, title });
      homeSections.push({ id, page, title, purpose: s.purpose, keywords: `${title} ${KEYWORDS[id]}` });
      let band = "";
      const group = GROUPS[s.group];
      if (group && !seenGroups.has(s.group)) {
        seenGroups.add(s.group);
        const n = sectionCount(s.group);
        const number = String(seenGroups.size);
        band = `<div class="s-band" id="${s.group}" role="group" aria-labelledby="${s.group}-h"><span class="s-band__number" aria-hidden="true">${number}</span><h2 class="s-band__title" id="${s.group}-h">${group.title}</h2><p class="s-band__count">${n} ${n === 1 ? "section" : "sections"}</p><p class="s-band__purpose">${group.purpose}</p></div>\n        `;
      }
      return `${band}<section id="${id}" aria-labelledby="${hid}" class="s-section">
          <h2 id="${hid}" class="s-h2">${title}<a class="s-anchor" href="#${id}" aria-label="Link to ${esc(title)}">#</a></h2>
          <p class="s-purpose">${s.purpose}</p>
          <p class="s-use"><strong>Use when</strong> ${s.useWhen}. <strong>Use instead</strong> ${s.useInstead}.</p>${fullReference(id)}${body}
        </section>`;
    },
  );
  return (
    out
      .replaceAll("<!--nav-->", nav(order))
      // One search: the header's on a wider screen, the same site search in the phone Contents sheet.
      .replace("<!--filter:sheet-->", searchForm(searchRoot, "sheet"))
  );
};

// --- Page
const STACKED = new Set([
  "typography",
  "forms",
  "segmented",
  "choice",
  "switch",
  "search",
  "combobox",
  "date",
  "progress",
  "callouts",
  "activity",
  "sliders",
  "maps",
  "property",
]);
// A page built from a source file in site/. Sources write plain relative paths (dist/, media/, docs/);
// a page one level down passes root "../" and every plain relative reference is rebased once, after the
// page is assembled, so its demos and examples need no second copy.
const rebase = (html, root) =>
  root === "./"
    ? html
    : html.replace(
        /\b(href|src|action|data-s-search)="(?![#/?]|[a-z][a-z0-9+.-]*:|\.\.?\/)([^"]*)"/g,
        (_, attr, value) => `${attr}="${root}${value}"`,
      );
const buildPage = (file, { nav, page, root, current }) => {
  let html = renderSections(readFileSync(join(SITE, file), "utf8"), {
    nav,
    page,
    searchRoot: root === "./" ? "" : root,
  })
    .replaceAll("{{version}}", esc(version))
    .replace(/<!--code:(\w+)\n([\s\S]*?)\n\s*-->/g, (_, lang, code) => codeBlock(code, lang))
    .replace(/<!--example:([\w-]+)-->/g, (_, name) => {
      const src = exampleMarkup(ROOT, `site/examples/${name}.html`).trimEnd();
      const cls = STACKED.has(name) ? "s-preview s-preview--stack" : "s-preview";
      return `<div class="s-example"><div class="${cls}">${src}</div>${exampleSource(src)}</div>`;
    })
    .replace("<!--colors-->", () => colors)
    .replace("<!--semantic-->", semantic.join("\n"))
    .replace("<!--fonts-->", fonts.join("\n"))
    .replace("<!--space-->", space.join("\n"))
    .replace("<!--marks-->", marks.join("\n"))
    .replace("<!--header-->", makeHeader(root, false, current))
    .replace("<!--resources-->", resourceFooter(root, "", "nav", 6))
    .replace(
      "</body>",
      `${file === "index.html" ? "" : resourceFooter(root, current === "components" ? "components/" : "")}<script type="module" src="docs-search.js"></script></body>`,
    )
    .replace(
      '<link rel="stylesheet" href="site.css" />',
      '<link rel="stylesheet" href="site.css" />\n    <link rel="stylesheet" href="docs-page.css" />',
    )
    .replace("</head>", headExtras(root, "playground/"));
  html = rebase(html, root);
  const left = html.match(/\{\{\w+\}\}|<!--[\w:-]+/);
  if (left) throw new Error(`site/${file}: unfilled placeholder ${left[0]}`);
  return html;
};
const componentsHtml = buildPage("components.html", {
  nav: buildNav,
  page: "components/",
  root: "../",
  current: "components",
});
let html = buildPage("index.html", { nav: buildHomeNav, page: "", root: "./", current: "docs" });
const missingSections = Object.keys(SECTIONS).filter((id) => !renderedIds.has(id));
if (missingSections.length)
  throw new Error(
    `section data without a section in site/index.html or site/components.html: ${missingSections}`,
  );
// Ids that moved to the components page: the home forwards old /#id links there (site/home-links.js).
const movedIds = [
  ...homeSections.filter((s) => s.page === "components/").map((s) => s.id),
  ...Object.keys(GROUPS),
];
html = html.replace("<html ", `<html data-s-moved="${movedIds.join(" ")}" `);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
writeFileSync(join(OUT, "index.html"), html);
mkdirSync(join(OUT, "components"));
writeFileSync(join(OUT, "components/index.html"), componentsHtml);
for (const f of [
  "site.css",
  "shell.css",
  "shell.js",
  "docs.js",
  "icons.js",
  "icons-page.css",
  "components-page.css",
  "icons-page.js",
  "map-demo.js",
  "docs-page.css",
  "card-demo.js",
  "toast-example.js",
  "docs-search.js",
  "home-links.js",
  "home.css",
  "home-preview.css",
  "home.js",
  "copy.js",
])
  cpSync(join(SITE, f), join(OUT, f));
// The home's brand demo: the theme builder's samples, generated here by the theme function so the home never
// loads it, each scoped to its data-u-brand.
{
  const { createTheme } = await import("../dist/theme.js");
  const { SAMPLES } = await import("../site/theme/model.js");
  const css = SAMPLES.map(({ id, primary, secondary, tertiary }) => {
    const { css } = createTheme({ name: id, colors: { primary, secondary, tertiary } });
    return css;
  });
  writeFileSync(
    join(OUT, "home-brands.css"),
    `/* Generated by build/site.mjs from the theme builder's samples; do not edit. */\n${css.join("\n")}\n`,
  );
}
// The agent run shown on the home: its page and script byte for byte as the agent left them, and the kit files
// it copied (its uniform/ folder) refreshed from this release, so kit fixes reach it as they would an adopter
// who upgrades.
cpSync(join(SITE, "runs"), join(OUT, "runs"), { recursive: true });
for (const run of readdirSync(join(SITE, "runs"))) {
  const kit = join(OUT, "runs", run, "uniform");
  if (!existsSync(kit)) continue;
  cpSync(join(ROOT, "dist/design.css"), join(kit, "design.css"));
  if (existsSync(join(kit, "behaviors")))
    for (const file of readdirSync(join(kit, "behaviors")))
      cpSync(join(ROOT, "dist/behaviors", file), join(kit, "behaviors", file));
}
// The one theme script lives with the workflow pages; the docs, Playground and patterns load this copy.
cpSync(join(ROOT, "workflows/theme.js"), join(OUT, "theme.js"));
writeFileSync(join(OUT, "tokens-demo.css"), `/* Generated by build/site.mjs. */\n${demoCss.join("\n")}\n`);
cpSync(join(ROOT, "dist"), join(OUT, "dist"), { recursive: true });
writeFileSync(
  join(OUT, "uniform-marks.zip"),
  zip(markFiles.map((f) => [f, readFileSync(join(ROOT, "dist/svg", f))])),
);
// The catalog is also served at /catalog/catalog.json (same bytes as /dist/catalog.json).
mkdirSync(join(OUT, "catalog"));
cpSync(join(ROOT, "dist/catalog.json"), join(OUT, "catalog/catalog.json"));
// Favicon that follows the browser's color scheme: the on-light icon, swapped for the on-dark colors in dark mode.
const onLight = readFileSync(join(ROOT, "dist/svg/uniform-icon-color.svg"), "utf8");
const onDark = readFileSync(join(ROOT, "dist/svg/uniform-icon-on-dark.svg"), "utf8");
const fills = (svg) => [...svg.matchAll(/fill="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1]);
const [inkLight, dotLight] = fills(onLight);
const [inkDark, dotDark] = fills(onDark);
writeFileSync(
  join(OUT, "favicon.svg"),
  onLight
    .replace(/ role="img" aria-label="[^"]*"><title>[^<]*<\/title>/, ">")
    .replace(`fill="${inkLight}"`, 'class="i"')
    .replace(`fill="${dotLight}"`, 'class="d"')
    .replace(
      "<g ",
      `<style>.i{fill:${inkLight}}.d{fill:${dotLight}}@media (prefers-color-scheme:dark){.i{fill:${inkDark}}.d{fill:${dotDark}}}</style><g `,
    ),
);
cpSync(join(ROOT, "agent"), join(OUT, "agent"), { recursive: true });
for (const f of ["llms.txt", "llms-full.txt"]) cpSync(join(ROOT, "dist", f), join(OUT, f)); // llmstxt.org lives at the site root
cpSync(join(ROOT, "workflows"), join(OUT, "workflows"), { recursive: true });
// /gallery/ is the Playground under its old name: only the assets the live previews load stay here, and the
// page itself is a static redirect (meta refresh, canonical link and a visible link; no script).
mkdirSync(join(OUT, "gallery"));
for (const f of ["img", "preview.css"])
  cpSync(join(ROOT, "gallery", f), join(OUT, "gallery", f), { recursive: true });
writeFileSync(
  join(OUT, "gallery/index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Playground · Uniform Design</title>
    <meta name="description" content="The gallery is now the Playground." />
    <meta http-equiv="refresh" content="0; url=../playground/" />
    <link rel="canonical" href="${SITE_URL}/playground/" />
    <link rel="stylesheet" href="../dist/design.css" />
    <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  </head>
  <body class="u-root">
    <main id="main" class="u-shell-layout u-shell-main">
      <h1 class="u-section-heading">Playground<span class="u-dot" aria-hidden="true"></span></h1>
      <p>The gallery moved. <a href="../playground/">Continue to the Playground</a>.</p>
    </main>
  </body>
</html>
`,
);
cpSync(join(ROOT, "gallery"), join(OUT, "playground"), { recursive: true });

// Starter welcome screen (/starter-astro/ and /starter/)
const starterHtml = `<!doctype html>
<html lang="en" data-u-brand="uniform">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Starter · Uniform Design</title>
    <meta
      name="description"
      content="A web-app starting point with a shared layout, theme support, interface controls, and an editable illustration."
    />
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <link rel="stylesheet" href="../dist/design.css" />
    <link rel="stylesheet" href="../dist/uniform.css" />
    <link rel="stylesheet" href="../shell.css" />
    <link rel="stylesheet" href="../site.css" />
    <script src="../theme.js"></script>
    ${headExtras("../", "starter", false)}
  <body class="u-root">
    <a class="u-skip" href="#main">Skip to content</a>
    ${makeHeader("../", false, "starter")}

    <div class="u-shell-layout s-starter-layout">
      <main id="main" class="u-shell-main">
        <section class="s-starter-hero">
          <div class="s-starter-intro">
            <h1 class="u-page-title">Your web <span class="s-nowrap">app<span class="u-dot" aria-hidden="true"></span></span></h1>
            <p class="s-starter-description">A starting point for your business, with a look you can make your own.</p>
          </div>

          <div class="s-starter-body">
            <div class="s-starter-preview">
              <button id="s-starter-playback" class="s-starter-stage" type="button" aria-label="Architectural walkthrough" disabled>
                <canvas id="s-starter-canvas" class="s-starter-canvas" width="640" height="360" aria-hidden="true"></canvas>
              </button>
            </div>
            <section class="s-starter-contents" aria-labelledby="starter-contents">
              <h2 id="starter-contents" class="u-group-label">Project contents</h2>
              <dl class="s-starter-inventory">
                <div><dt>Appearance</dt><dd>Colors, type, light and dark</dd></div>
                <div><dt>Layout + navigation</dt><dd>A page to make your own</dd></div>
                <div><dt>Interface essentials</dt><dd>Forms, buttons, icons</dd></div>
                <div><dt>Interactive illustration</dt><dd>A space to explore</dd></div>
              </dl>
            </section>
          </div>

          <nav class="s-starter-grid" aria-label="Starter resources">
            <a class="s-starter-card" href="../docs/">
              <span class="s-starter-card__title">Docs <span aria-hidden="true">&rarr;</span></span>
            </a>
            <a class="s-starter-card" href="../components/">
              <span class="s-starter-card__title">Components <span aria-hidden="true">&rarr;</span></span>
            </a>
            <a class="s-starter-card" href="../theme/">
              <span class="s-starter-card__title">Theme <span aria-hidden="true">&rarr;</span></span>
            </a>
          </nav>
        </section>
      </main>
    </div>

    <script type="module" src="../shell.js"></script>
    <script src="../starter-walkthrough.js" defer></script>
  </body>
</html>
`;
cpSync(join(ROOT, "starter/public/walkthrough.js"), join(OUT, "starter-walkthrough.js"));
mkdirSync(join(OUT, "starter"), { recursive: true });
writeFileSync(join(OUT, "starter/index.html"), starterHtml);
mkdirSync(join(OUT, "starter-astro"), { recursive: true });
writeFileSync(
  join(OUT, "starter-astro/index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0;url=../starter/"><link rel="canonical" href="${SITE_URL}/starter/"><title>Starter</title></head><body><a href="../starter/">Open the starter</a></body></html>`,
);

// Ship the initial lab as HTML; enhancement must not reveal an entire hidden page.
const initialPreset = presets[0];
const initialCode = initialPreset.render(initialPreset.title, initialPreset.states[0]);
// Firefox does not match 'self' inside about:srcdoc, so this static first preview allows http(s)
// stylesheets, images and fonts while still blocking every script, inline style and frame. The Playground
// script swaps in a policy naming the exact URLs before any edit is shown.
const initialPreview = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src http: https:; style-src http: https:; font-src http: https:; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../dist/design.css?v=${createHash(
  "sha256",
)
  .update(readFileSync(join(ROOT, "dist/design.css")))
  .digest("hex")
  .slice(
    0,
    10,
  )}"><link rel="stylesheet" href="../dist/widgets.css"><link rel="stylesheet" href="../dist/map.css"><link rel="stylesheet" href="preview.css?v=${createHash(
  "sha256",
)
  .update(readFileSync(join(ROOT, "gallery/preview.css")))
  .digest("hex")
  .slice(
    0,
    10,
  )}"><title>Pattern preview</title></head><body class="u-root"><main class="p-content" aria-label="Component preview"><h1 class="u-sr">Component preview</h1><div class="u-app p-markup">${initialCode}</div></main></body></html>`;
// A wireframe thumbnail per pattern: line drawings only, in the current text color.
const GLYPHS = {
  "map-list":
    '<rect x="2" y="3" width="44" height="26" rx="3"/><path d="M26 3v26M6 9h14M6 15h14M6 21h14"/><circle cx="36" cy="14" r="3"/>',
  "multi-step-intake":
    '<circle cx="9" cy="8" r="3"/><circle cx="24" cy="8" r="3"/><circle cx="39" cy="8" r="3"/><path d="M12 8h9M27 8h9M6 18h36M6 24h22"/>',
  "status-dashboard":
    '<rect x="3" y="4" width="12" height="9" rx="2"/><rect x="18" y="4" width="12" height="9" rx="2"/><rect x="33" y="4" width="12" height="9" rx="2"/><path d="M5 28V20l7 3 8-8 8 6 8-7 7 4v10z"/>',
  "searchable-collection":
    '<rect x="3" y="3" width="42" height="7" rx="3"/><path d="M7 17h34M7 23h34M7 29h22"/>',
  "component-states":
    '<rect x="3" y="5" width="12" height="8" rx="2"/><rect x="18" y="5" width="12" height="8" rx="2"/><rect x="33" y="5" width="12" height="8" rx="2"/><path d="M3 21h12M18 21h12M33 21h12M3 27h8M18 27h8M33 27h8"/>',
  calculator:
    '<rect x="12" y="2" width="24" height="28" rx="3"/><path d="M16 8h16M17 15h3M22.5 15h3M28 15h3M17 21h3M22.5 21h3M28 21h3"/>',
  "property-detail": '<path d="m3 19 21-16 21 16M9 14v22h30V14M19 36v-10h10v10"/>',
  records: '<rect x="3" y="4" width="42" height="24" rx="3"/><path d="M3 11h42M3 18h42M17 11v17"/>',
  form: '<path d="M6 7h14M6 14h36M6 22h36M6 28h12"/><rect x="26" y="25" width="16" height="5" rx="2"/>',
  empty: '<rect x="14" y="3" width="20" height="14" rx="3"/><path d="M10 24h28M17 29h14"/>',
  buttons:
    '<rect x="4" y="11" width="22" height="10" rx="3"/><rect x="30" y="11" width="14" height="10" rx="3"/>',
  callout: '<rect x="3" y="8" width="42" height="16" rx="3"/><path d="M9 16h6M20 13h20M20 19h12"/>',
  auth: '<rect x="12" y="3" width="24" height="26" rx="3"/><path d="M17 10h14M17 16h14"/><rect x="17" y="22" width="14" height="3" rx="1.5"/>',
};
const glyph = (id) =>
  `<svg class="g-glyph u-media__icon" viewBox="0 0 48 32" width="32" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[id] ?? ""}</svg>`;
const PICKER_GROUPS = [
  ["Full pages", true],
  ["Parts", false],
];
const presetLink = (preset, current) =>
  `<a href="preview/${esc(preset.id)}.html" data-preset="${esc(preset.id)}"${current ? ' aria-current="page"' : ""} class="u-media u-media--small">${glyph(preset.id)}<span class="u-media__body"><strong class="u-media__title">${esc(preset.name)}</strong><span class="u-media__text">${esc(preset.description)}</span></span></a>`;

// No-JavaScript pattern pages: the pattern, then its HTML in a plain code block.
mkdirSync(join(OUT, "playground/preview"), { recursive: true });
const cssHash = (f) =>
  createHash("sha256")
    .update(readFileSync(join(ROOT, f)))
    .digest("hex")
    .slice(0, 10);
for (const preset of presets) {
  const code = preset.render(preset.title, preset.states[0]);
  const shown = preset.live
    ? `<iframe class="g-static-frame" height="720" title="${esc(preset.name)} preview" referrerpolicy="no-referrer" src="${esc(preset.live)}"></iframe>`
    : `<div class="g-static-part">${code.replace(/ style="[^"]*"/g, "")}</div>`;
  writeFileSync(
    join(OUT, `playground/preview/${preset.id}.html`),
    `<!doctype html>
<html lang="en" data-u-brand="uniform">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(preset.name)} · Playground · Uniform Design</title>
    <meta name="description" content="${esc(preset.description)}. Example data." />
    <link rel="stylesheet" href="../../dist/design.css" />
    <link rel="stylesheet" href="../../dist/uniform.css" />
    <link rel="stylesheet" href="../../shell.css" />
    <link rel="stylesheet" href="../gallery.css" />
    <script src="../../theme.js"></script>
    <link rel="icon" href="../../favicon.svg" type="image/svg+xml" />
  </head>
  <body class="u-root">
    <a class="u-skip" href="#main">Skip to content</a>
    ${makeHeader("../../", true)}
    <main id="main" class="g-main u-shell-layout u-shell-main">
      <p><a href="../#${esc(preset.id)}">← Playground</a></p>
      <h1 class="u-section-heading">${esc(preset.name)}<span class="u-dot" aria-hidden="true"></span></h1>
      <p class="g-value">${esc(preset.description)}</p>
      <div class="g-static">${shown}</div>
      <p class="u-meta">Example data</p>
      <h2 class="u-heading">HTML</h2>
      <pre class="g-code"><code>${esc(preset.live ? preset.markup : code)}</code></pre>
    </main>
    <script type="module" src="../../shell.js"></script>
  </body>
</html>
`,
  );
}

for (const p of ["playground/index.html"]) {
  const path = join(OUT, p);
  const html = readFileSync(path, "utf8")
    .replaceAll("{{version}}", esc(version))
    .replace("<!--header-->", makeHeader("../", true))
    .replace(
      "<!--component-presets-->",
      PICKER_GROUPS.map(
        ([label, live]) =>
          `<p class="u-group-label">${label}</p><div class="g-group u-overflow">${presets
            .filter((preset) => Boolean(preset.live) === live)
            .map((preset) => presetLink(preset, preset === initialPreset))
            .join("")}</div>`,
      ).join(""),
    )
    .replace(
      "<!--starter-options-->",
      PICKER_GROUPS.map(
        ([label, live]) =>
          `<optgroup label="${label}">${presets
            .filter((preset) => Boolean(preset.live) === live)
            .map((preset) => `<option value="${esc(preset.id)}">${esc(preset.name)}</option>`)
            .join("")}</optgroup>`,
      ).join(""),
    )
    .replace(
      "<!--initial-states-->",
      initialPreset.states.map((state) => `<option>${esc(state)}</option>`).join(""),
    )
    .replace("{{initial-title}}", esc(initialPreset.title))
    .replace("{{initial-name}}", esc(initialPreset.name))
    .replace("{{initial-description}}", esc(initialPreset.description))
    .replace("{{initial-static}}", `preview/${esc(initialPreset.id)}.html`)
    .replace("{{initial-live}}", esc(initialPreset.live))
    .replace('srcdoc=""', `srcdoc="${esc(initialPreview)}"`)
    .replaceAll("<!--initial-code-->", esc(initialCode))
    .replace("</body>", `${resourceFooter("../", "playground/")}</body>`)
    .replace("</head>", headExtras("../", "../"));
  writeFileSync(path, html);
}

// Published reference pages share the docs chrome; standalone fixtures retain their app shell.
for (const page of routes.map((route) => route.file)) {
  const path = join(OUT, "workflows", page);
  let source = readFileSync(path, "utf8")
    // The theme script runs after every stylesheet: WebKit can keep stale inherited styles on <body>
    // when a blocking script precedes the stylesheets.
    .replace('<script src="theme.js"></script>', "")
    .replace(
      "</head>",
      `<link rel="stylesheet" href="../shell.css" /><script src="../theme.js"></script>${headExtras("../", "../playground/", false)}`,
    )
    .replace(
      '<div class="u-app">',
      `${makeHeader("../", false, "patterns")}<div class="u-shell-layout u-shell-main s-explore"><div class="u-app u-workbench s-pattern-layout">`,
    )
    .replace(/<a class="u-app__brand"[\s\S]*?<\/a>/, '<p class="u-eyebrow">Reference patterns</p>')
    .replace(/<div class="u-app__utility">[\s\S]*?<\/div>/, "")
    .replace(
      /<span class="u-eyebrow" style="[^"]*">Resources<\/span>[\s\S]*?<a href="..\/playground\/">Playground<\/a>/g,
      "",
    )
    .replace(
      /<nav class="u-nav u-app__desktop-nav"[\s\S]*?<\/nav>/,
      workspaceNav("../", page).replace('class="u-nav"', 'class="u-nav u-app__desktop-nav"'),
    )
    .replace(
      /<nav class="u-nav" aria-label="Mobile patterns">[\s\S]*?<\/nav>/,
      workspaceNav("../", page)
        .replace(/<p[\s\S]*?<\/p>/, "")
        .replace('aria-label="Playground library"', 'aria-label="Mobile patterns"'),
    )
    .replace(/<p class="u-eyebrow">Reference patterns<\/p>/, "")
    .replace(/<header class="u-page-header">[\s\S]*?<\/header>/, "")
    .replace(
      "</body>",
      `</div>${resourceFooter("../")}<script type="module" src="../shell.js"></script></body>`,
    );
  writeFileSync(path, source);
}
{
  const path = join(OUT, "agent/index.html");
  const source = readFileSync(path, "utf8")
    // The docs site uses the Uniform brand theme.
    .replace('<html lang="en"', '<html lang="en" data-u-brand="uniform"')
    .replace(
      '<link rel="stylesheet" href="../dist/design.css" />',
      '<link rel="stylesheet" href="../dist/design.css" /><link rel="stylesheet" href="../dist/uniform.css" />',
    )
    .replace(
      '<script src="../workflows/theme.js"></script>',
      '<link rel="stylesheet" href="../shell.css" /><script src="../theme.js"></script>',
    )
    .replace("</head>", `${headExtras("../", "../playground/", false)}`)
    .replace(
      '<main class="u-workspace">',
      `<a class="u-skip" href="#main">Skip to content</a>${makeHeader("../", false, "agent")}<main id="main" class="u-shell-layout u-shell-main s-agent-main">`,
    )
    .replace('<a href="../">Uniform Design</a>', '<p class="u-meta a-kicker">Developer resources</p>')
    .replace(
      "</body>",
      `${resourceFooter("../", "agent/")}<script type="module" src="../shell.js"></script><script type="module" src="../docs-search.js"></script></body>`,
    );
  writeFileSync(path, source);
}

// The theme builder (/theme/): a tool page on the docs chrome. Its script, worker, stylesheet and
// strings are copied as they are; only the header and cache-busted head extras are filled in.
cpSync(join(SITE, "theme"), join(OUT, "theme"), { recursive: true });
// Shared example dataset and sample media (docs site only; never part of the npm package).
cpSync(join(SITE, "data"), join(OUT, "data"), { recursive: true });
cpSync(join(SITE, "media"), join(OUT, "media"), { recursive: true });
{
  const path = join(OUT, "theme/index.html");
  const cdn = JSON.parse(readFileSync(join(ROOT, "dist/cdn.json"), "utf8")).files["design.css"];
  const initial = readFileSync(path, "utf8");
  const { SAMPLES } = await import("../site/theme/model.js");
  const { EN } = await import("../site/theme/messages.js");
  const initialSamples = SAMPLES.map(
    ({ id }) =>
      `<button type="button" class="t-sample" data-sample="${id}" aria-pressed="false" disabled><span class="t-sample__bands" aria-hidden="true">${'<span class="t-sample__band"></span>'.repeat(3)}</span><span class="t-sample__name">${esc(EN[`theme.sample.${id}`])}</span></button>`,
  ).join("");
  const composition = initial.match(/<template id="t-composition">([\s\S]*?)<\/template>/)[1];
  // The first paint uses the same composition as the hydrated preview, so module/worker loading cannot collapse it.
  const staticStage = (mode) =>
    composition
      .replace(/\b(id|for)="([^"]+)"/g, (_, key, value) => `${key}="${value}-${mode}"`)
      .replace(
        /\b(aria-labelledby|aria-describedby)="([^"]+)"/g,
        (_, key, value) =>
          `${key}="${value
            .split(/\s+/)
            .map((id) => `${id}-${mode}`)
            .join(" ")}"`,
      );
  const source = initial
    .replace('<div class="t-samples__row"></div>', `<div class="t-samples__row">${initialSamples}</div>`)
    .replace(
      /(<div\s+class="t-stage"\s+id="t-stage-(light|dark)"[^>]*>)\s*<\/div>/g,
      (_, open, mode) => `${open}${staticStage(mode)}</div>`,
    )
    .replace("{{cdn-url}}", cdn.url)
    .replace("{{cdn-integrity}}", cdn.integrity)
    .replace("<!--header-->", makeHeader("../", false, "theme"))
    .replace("<!--head-->", headExtras("../", "../playground/", false).replace(/\n\s*<\/head>$/, ""))
    .replace(
      "</body>",
      `${resourceFooter("../", "theme/")}<script type="module" src="../docs-search.js"></script></body>`,
    );
  writeFileSync(path, source);
}

// The icon browser (/icons/): generated by build/icons.mjs on the docs chrome (the same header, theme script and
// shell script as the other docs pages). Its stylesheet and script are site/icons-page.*, served from the site.
{
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  mkdirSync(join(OUT, "icons"));
  writeFileSync(
    join(OUT, "icons/index.html"),
    browserPage(loadIcons(ROOT), pkg, {
      root: "../",
      head:
        [
          '<link rel="stylesheet" href="../dist/design.css" />',
          '<link rel="stylesheet" href="../dist/uniform.css" />',
          '<link rel="stylesheet" href="../shell.css" />',
          '<link rel="stylesheet" href="../icons-page.css" />',
          '<script src="../theme.js"></script>',
          '<script src="../dist/behaviors/core.js" defer></script>',
          '<script src="../dist/behaviors/code-block.js" defer></script>',
        ].join("\n") + headExtras("../", "../playground/", false).replace(/\n\s*<\/head>$/, ""),
      header: makeHeader("../", false, "icons"),
      footer: `${resourceFooter("../", "icons/")}<script type="module" src="../shell.js"></script><script type="module" src="../icons-page.js"></script><script type="module" src="../docs-search.js"></script>`,
    }),
  );
}

// Link previews (iMessage, Slack, social) and Safari's share sheet: the same Open Graph and Twitter
// tags as the main site, filled from each page's own title and description. Images come from
// scripts/render-share.mjs and need absolute URLs.
const metaDescription = (html) => html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1];
// One detail page per record in the shared example dataset (build/property-pages.mjs fills the
// property-detail pattern). They sit in the same chrome as the map page and share its URLs: workflows/property-<id>.html.
const propertyShares = new Map();
cpSync(join(SITE, "share"), join(OUT, "share"), { recursive: true });
const mapFile = join(OUT, "workflows/map.html");
const mapPage = readFileSync(mapFile, "utf8");
const pages = propertyPages(ROOT, SITE_URL);
for (const page of pages) {
  const path = `workflows/property-${page.id}.html`;
  propertyShares.set(path, {
    image: page.image,
    alt: page.imageAlt,
    title: page.title,
    price: page.price,
    id: page.id,
  });
  writeFileSync(
    join(OUT, path),
    mapPage
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(page.title)} · Uniform Design</title>`)
      .replace("</head>", `<meta name="description" content="${esc(page.description)}"></head>`)
      .replace('src="map-preview.js"', 'src="listing-map.js"')
      .replace(
        /(<main id="main" class="u-workspace">)[\s\S]*(<\/main>)/,
        (_, open, close) => `${open}${page.body}${close}`,
      ),
  );
}
writeFileSync(
  join(OUT, "workflows/property-detail.html"),
  mapPage
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(pages[0].title)} · Uniform Design</title>`)
    .replace("</head>", `<meta name="description" content="${esc(pages[0].description)}"></head>`)
    .replace('src="map-preview.js"', 'src="listing-map.js"')
    .replace(
      /(<main id="main" class="u-workspace">)[\s\S]*(<\/main>)/,
      (_, open, close) => `${open}${pages[0].body}${close}`,
    ),
);
// Reference pages: /docs/<id>/ for every catalog entry, the /docs/ index and the search index.
const docsShell = {
  routes,
  stacked: STACKED,
  exampleSource,
  codeBlock,
  searchForm,
  head: (root) => headExtras(root, `${root}playground/`, false),
  header: (root) => makeHeader(root, false, "docs-page"),
  footer: (root, menu) =>
    `${resourceFooter(root, "docs/")}${menu ? `<script src="${root}dist/context-menu.js" defer></script>` : ""}<script type="module" src="${root}shell.js"></script><script src="${root}dist/interactions.js" defer></script><script type="module" src="${root}docs.js"></script><script type="module" src="${root}docs-search.js"></script>`,
};
mkdirSync(join(OUT, "docs"));
for (const model of docModels) {
  mkdirSync(join(OUT, "docs", model.id));
  writeFileSync(
    join(OUT, "docs", model.id, "index.html"),
    renderPage(model, docModels, docTree, docsShell, ROOT, cdn),
  );
}
writeFileSync(join(OUT, "docs/index.html"), renderIndex(docModels, docTree, docsShell));
const TOOLS = [
  {
    u: "playground/",
    t: "Playground",
    d: "Edit starters and see them live.",
    k: "playground, try, editor, starters, preview",
  },
  {
    u: "theme/",
    t: "Theme builder",
    d: "Make a brand of your own.",
    k: "theme, brand, colors, logo, light, dark, stylesheet",
  },
  { u: "icons/", t: "Icons", d: "Browse and copy every icon.", k: "icons, glyphs, sprite, symbols, lucide" },
  {
    u: "agent/",
    t: "Agents",
    d: "The machine-readable contract for AI agents.",
    k: "agent, ai, mcp, catalog, llms",
  },
  {
    u: "dist/catalog.json",
    t: "Design catalog",
    d: "Every component and pattern as JSON.",
    k: "catalog, json, api, contract, machine readable",
  },
];
writeFileSync(join(OUT, "docs/search.json"), JSON.stringify(searchIndex(docModels, homeSections, TOOLS)));
const DOC_PAGES = ["docs/index.html", ...docModels.map((m) => `docs/${m.id}/index.html`)];

for (const f of ["og.png", "apple-touch-icon.png"]) cpSync(join(SITE, f), join(OUT, f));
for (const p of [
  "index.html",
  "components/index.html",
  "playground/index.html",
  "workflows/index.html",
  "workflows/dashboard.html",
  "workflows/workspace.html",
  "workflows/states.html",
  "workflows/map.html",
  "workflows/calculator.html",
  "agent/index.html",
  "theme/index.html",
  "icons/index.html",
  ...DOC_PAGES,
  ...propertyShares.keys(),
]) {
  const file = join(OUT, p);
  const html = readFileSync(file, "utf8");
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  // Pages without their own description share the home page's.
  const description = metaDescription(html) ?? metaDescription(readFileSync(join(OUT, "index.html"), "utf8"));
  const url = `${SITE_URL}/${p.replace(/index\.html$/, "")}`;
  const image = `${SITE_URL}/${propertyShares.get(p)?.image || "og.png"}`;
  const imageAlt = propertyShares.get(p)?.alt || "Uniform Design logo";
  const tags = [
    `<link rel="canonical" href="${url}" />`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Uniform Design" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:site" content="@UniformChicago" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ];
  writeFileSync(file, html.replace("</head>", `${tags.join("\n    ")}\n  </head>`));
}

const publishedExamples = publishPlaygroundExamples({ out: OUT, routes, siteUrl: SITE_URL });

// Cache-busting: every local CSS/JS/SVG reference gets ?v=<content hash>. GitHub Pages caches files
// for 10 minutes under fixed URLs, so without this a fresh page can run last release's CSS and JS.
// Module imports are rewritten in dependency order before HTML, so a changed child also changes its
// importer’s fingerprint.
const hashOf = (path) => createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
const bust = (file, pattern) => {
  const src = readFileSync(file, "utf8");
  const out = src.replace(pattern, (all, pre, ref, post) => {
    if (/^(\/|[a-z]+:)/i.test(ref)) return all; // absolute or external: not ours
    const target = resolve(dirname(file), ref);
    if (!existsSync(target)) return all;
    return `${pre}${ref}?v=${hashOf(target)}${post}`;
  });
  writeFileSync(file, out);
};
const IMPORT = /(from ")(\.\.?\/[^"?#]+\.m?js)(")/g;
const ATTR = /((?:href|src)=")([^"?#]+\.(?:css|m?js|svg))(")/g;
const siteModules = new Set(
  [
    OUT,
    join(OUT, "playground"),
    join(OUT, "agent"),
    join(OUT, "theme"),
    publishedExamples.runtimeDir,
  ].flatMap((dir) =>
    readdirSync(dir)
      .filter((file) => /\.m?js$/.test(file))
      .map((file) => join(dir, file)),
  ),
);
const fingerprinted = new Set();
function fingerprintModule(file, visiting = new Set()) {
  if (fingerprinted.has(file) || visiting.has(file)) return;
  visiting.add(file);
  for (const [, , ref] of readFileSync(file, "utf8").matchAll(IMPORT)) {
    const dependency = resolve(dirname(file), ref);
    if (siteModules.has(dependency)) fingerprintModule(dependency, visiting);
  }
  visiting.delete(file);
  bust(file, IMPORT);
  fingerprinted.add(file);
}
// Fingerprint children first: presets imports the registry, and the Playground imports presets.
for (const file of siteModules) fingerprintModule(file);
for (const p of [
  "index.html",
  "components/index.html",
  "playground/index.html",
  ...presets.map((preset) => `playground/preview/${preset.id}.html`),
  ...publishedExamples.htmlFiles,
  "agent/index.html",
  "theme/index.html",
  "icons/index.html",
  ...DOC_PAGES,
])
  bust(join(OUT, p), ATTR);
console.log(`_site/ built for v${version}`);
