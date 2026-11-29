// What markup needs a script to work, keyed on the kit attribute (never on a class): each row names the
// attribute, the behavior part (interactions/parts/<part>.js, shipped as behaviors/<part>.js) or standalone
// script that makes it work, and the catalog entry that documents it. A page that loads interactions.js has
// every part. tests/unit/doctor-markers.test.mjs checks each row against the part's source and the catalog.
export const NEEDS_SCRIPT = [
  { attribute: "data-u-validate", part: "validation", entry: "field" },
  { attribute: "data-u-stepper", part: "stepper", entry: "multi-step-intake" },
  { attribute: "data-u-collection", part: "collection", entry: "searchable-collection" },
  { attribute: "data-u-listing", part: "listing", entry: "property-detail" },
  { attribute: "data-u-dialog-open", part: "dialog", entry: "dialog" },
  { attribute: "data-u-sheet-open", part: "sheet", entry: "sheet" },
  { attribute: "data-u-combobox", part: "combobox", entry: "combobox" },
  { attribute: "data-u-carousel", part: "carousel", entry: "carousel" },
  { attribute: "data-u-hotspots", part: "hotspots", entry: "hotspots" },
  { attribute: "data-u-file", part: "file", entry: "file" },
  { attribute: "data-u-date-range", part: "date", entry: "date" },
  { attribute: "data-u-sortable", part: "table", entry: "table" },
  { attribute: "data-u-review", part: "review", entry: "review" },
  { attribute: "data-u-viewer", part: "viewer", entry: "viewer" },
  { attribute: "data-u-tour", part: "tour", entry: "tour" },
  { attribute: "data-u-number", script: "format.js", entry: "field" },
].map((row) => ({ ...row, file: row.script || `behaviors/${row.part}.js` }));

// Files whose text is markup that carries the attributes (not docs, which only talk about them).
export const MARKUP_FILE = /\.(html?|vue|svelte|astro|jsx|tsx|php|erb|njk|liquid|hbs|ejs|twig)$/i;

// A marker (a data-u-* attribute, an element or a block name) as a whole token.
export const tokenPattern = (token) =>
  new RegExp(`(?<![\\w-])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`);
