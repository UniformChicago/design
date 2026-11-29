// Generated reference pages: one page per catalog entry at /docs/<id>/, an index at /docs/, and the
// search index. The catalog is the single source: its fragments carry the guidance (use when, use instead,
// context, forces, relationships, when not to use) and a `docs` object with the placement. Pure functions: build/site.mjs passes in the site shell and writes the files.
import { readFileSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { renderCardDemo } from "./card-demo.mjs";
import { hasComponentDemo, renderComponentDemo } from "./component-demo.mjs";
import { exampleMarkup } from "./example-assets.mjs";

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const REPO = "https://github.com/UniformChicago/design/blob/main/";
const FILLER_NOTE = "Example data: Draftline Realty is fictional and its photos are AI-generated.";

// Fields every entry needs, by kind. A missing one throws, so no page ships without them.
const ALL = ["title", "purpose", "maturity", "introduced", "module", "css", "dependencies"];
const FULL = ["states", "requirements", "customization", "limitations", "verification", "markup", "source"];
export const REQUIRED = {
  foundation: ALL,
  component: [...ALL, ...FULL, "weight"],
  pattern: [...ALL.filter((f) => f !== "css"), ...FULL, "weight"],
};
const present = (v) =>
  Array.isArray(v) ? true : typeof v === "object" && v !== null ? true : !!v?.toString().trim();

// Returns the list of problems for one catalog entry (empty when it is complete).
export function entryProblems(entry, kind, sectionInfo = {}) {
  const problems = [];
  for (const field of REQUIRED[kind]) {
    const v = entry[field];
    if (
      v === undefined ||
      v === null ||
      !present(v) ||
      (Array.isArray(v) && !v.length && field !== "dependencies")
    )
      problems.push(`missing ${field}`);
  }
  if (entry.weight && !(Number.isFinite(entry.weight.css) && Number.isFinite(entry.weight.js)))
    problems.push("weight needs css and js byte counts");
  const keywords = entry.docs?.keywords ?? sectionInfo.keywords;
  if (!entry.useWhen?.trim()) problems.push("missing useWhen");
  if (!Array.isArray(entry.useInstead)) problems.push("missing useInstead");
  if (!keywords?.trim()) problems.push("missing keywords");
  return problems;
}

// The page models, in catalog order. ctx: { sections, keywords, subOf, root (repo root) }.
export function buildModels(catalog, ctx) {
  const models = [];
  const seen = new Set();
  const add = (entry, kind) => {
    if (seen.has(entry.id)) throw new Error(`docs page "${entry.id}": duplicate id`);
    seen.add(entry.id);
    const guide = entry.docs ?? {};
    const stem = entry.source ? basename(entry.source, ".html") : "";
    const section =
      guide.section ??
      [stem, entry.id].find((s) => s && ctx.sections[s] && kind !== "pattern" && kind !== "foundation");
    const sec = section ? ctx.sections[section] : undefined;
    if (guide.section && !sec) throw new Error(`docs page "${entry.id}": unknown section ${guide.section}`);
    const info = { keywords: section ? ctx.keywords[section] : undefined };
    const problems = entryProblems(entry, kind, info);
    if (problems.length) throw new Error(`docs page "${entry.id}" (${kind}): ${problems.join(", ")}`);
    let navGroup;
    if (kind === "foundation") navGroup = "Foundations";
    else if (kind === "pattern") navGroup = "Patterns";
    else {
      navGroup =
        guide.sub ?? ctx.subOf(section) ?? (sec?.group === "visualizations" ? "Visualizations" : undefined);
      if (!navGroup) throw new Error(`docs page "${entry.id}": needs a sub-group`);
    }
    models.push({
      ...entry,
      kind,
      section,
      navGroup,
      keywords: [guide.keywords, section && ctx.keywords[section]].filter(Boolean).join(", "),
      live: guide.live,
      example: guide.example,
    });
  };
  for (const e of catalog.foundations) add(e, "foundation");
  for (const e of catalog.components) add(e, "component");
  for (const e of catalog.patterns) add(e, "pattern");
  return models;
}

// Section id -> its reference pages, primary first (the page named like the section).
export function referencesBySection(models) {
  const map = new Map();
  for (const m of models) {
    if (!m.section) continue;
    if (!map.has(m.section)) map.set(m.section, []);
    map.get(m.section).push(m);
  }
  for (const [id, list] of map) list.sort((a, b) => (b.id === id) - (a.id === id));
  return map;
}

const ORDER = [
  "Foundations",
  "Actions",
  "Display",
  "Forms",
  "Overlays",
  "Media",
  "Visualizations",
  "Patterns",
];
const COMPONENT_SUBS = ["Actions", "Display", "Forms", "Overlays", "Media"];
// The sidebar structure, shared by every generated page and the index.
export function navTree(models) {
  const by = (label) => models.filter((m) => m.navGroup === label);
  return [
    { label: "Foundations", items: by("Foundations") },
    { label: "Components", subs: COMPONENT_SUBS.map((s) => ({ label: s, items: by(s) })) },
    { label: "Visualizations", items: by("Visualizations") },
    { label: "Patterns", items: by("Patterns") },
  ].filter((g) => (g.subs ? g.subs.some((s) => s.items.length) : g.items.length));
}
export const pageUrl = (root, id) => `${root}docs/${id}/`;

function navHtml(tree, root, currentId) {
  const item = (m) =>
    `<li><a href="${pageUrl(root, m.id)}"${m.id === currentId ? ' aria-current="page"' : ""}>${esc(m.title)}</a></li>`;
  // One flat level of named groups: component sub-groups sit beside the other groups, each under a quiet label.
  const group = (label, items) =>
    `<div class="s-navgroup"><p class="u-group-label s-group">${label}</p><ul class="u-nav">${items.map(item).join("")}</ul></div>`;
  return tree
    .flatMap((g) =>
      g.subs
        ? g.subs.filter((s) => s.items.length).map((s) => group(s.label, s.items))
        : [group(g.label, g.items)],
    )
    .join("");
}

const bytes = (n) => `${n.toLocaleString("en-US")} B`;

// Script and stylesheet lines for the entry, from dist/cdn.json (the exact bytes, with integrity).
export function cdnSnippet(model, cdn) {
  const lines = [];
  const notes = [];
  const deps = model.dependencies.length ? model.dependencies : ["design.css"];
  for (const dep of deps) {
    const name = dep.replace(/\s*\(.*\)$/, "").trim();
    if (cdn.files[name]) lines.push(cdn.files[name].html);
    else if (/^UniformInteractions\.mount/.test(name))
      lines.push("<script>\n  UniformInteractions.mount(document);\n</script>");
    else notes.push(name);
  }
  return { code: [...new Set(lines)].join("\n"), notes };
}

const testItem = (cmd) => {
  const file = cmd.match(/tests\/[\w./-]+\.mjs/)?.[0];
  return file
    ? `<li><code>${esc(cmd.replace(file, ""))}</code><a href="${REPO}${file}">${esc(file)}</a></li>`
    : `<li><code>${esc(cmd)}</code></li>`;
};

// The pattern-language fields as one section, written as a kit facts list. A field an entry does not carry
// yet (it is on catalog/pattern-language-todo.json) is left out.
// A pattern-language field is a string, a list or a list of { id, when }: flatten any of them to words, never
// to "[object Object]".
export function fieldText(v) {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(fieldText).filter(Boolean).join("; ");
  if (typeof v === "object") return [v.id, v.when ?? v.text ?? v.title].filter(Boolean).join(" when ");
  return String(v);
}
const sentence = (t) => {
  const text = fieldText(t).trim();
  return /[.!?]$/.test(text) ? text : `${text}.`;
};
export function guidanceSection(model, models, root) {
  const byId = new Map(models.map((m) => [m.id, m]));
  const link = (id) => {
    const m = byId.get(id);
    return m ? `<a href="${pageUrl(root, id)}">${esc(m.title)}</a>` : esc(id);
  };
  const lines = (items) =>
    `<ul class="dp-list s-prose">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
  const rows = [];
  const row = (term, body) => rows.push(`<dt>${term}</dt><dd>${body}</dd>`);
  if (model.useWhen) row("Use when", esc(sentence(model.useWhen)));
  if (model.useInstead?.length)
    row(
      "Use instead",
      `<ul class="dp-list dp-instead s-prose">${model.useInstead.map((a) => `<li>${link(a.id)} when ${esc(a.when)}.</li>`).join("")}</ul>`,
    );
  if (model.whenNotToUse?.length) row("When not to use it", lines(model.whenNotToUse));
  if (!rows.length) return "";
  return `<section id="dp-guide" class="dp-sec dp-guide" aria-labelledby="dp-guide-h"><h2 id="dp-guide-h" class="s-h2">When to use it</h2><dl class="u-facts u-facts--stacked s-prose">${rows.join("")}</dl></section>`;
}

function related(model, models) {
  const ids = new Set();
  const byId = new Map(models.map((m) => [m.id, m]));
  if (model.kind === "pattern") model.components?.forEach((c) => ids.add(c));
  if (model.kind === "component")
    for (const p of models) if (p.kind === "pattern" && p.components?.includes(model.id)) ids.add(p.id);
  if (model.section) for (const m of models) if (m.section === model.section) ids.add(m.id);
  for (const m of models)
    if (ids.size < 6 && m.kind === model.kind && m.navGroup === model.navGroup) ids.add(m.id);
  ids.delete(model.id);
  return [...ids].slice(0, 6).map((id) => byId.get(id));
}

// Examples are written for an adopter who copied dist/ to /design/. The docs site serves the kit files
// (design.css, icons.svg, ...) from its dist/ folder and the photos from gallery/ and media/, so a
// /design/ reference to a file directly inside dist/ points there; `root` is the path back to the site root
// from the page, so the result is right at every page depth.
const DIST_FILE = /^[\w.-]+\.(css|js|svg|json)(#|$)/;
export function rewriteRefs(html, root) {
  return html.replace(/\b(src|href|poster|data-u-tour)="([^"]*)"/g, (all, attr, value) => {
    if (value.startsWith("/design/")) {
      const rest = value.slice(8);
      return `${attr}="${root}${DIST_FILE.test(rest) ? "dist/" : ""}${rest}"`;
    }
    if (!value || /^(#|\/|[a-z][a-z0-9+.-]*:)/i.test(value)) return all;
    return `${attr}="${root}${value}"`;
  });
}

function exampleFor(model, repo) {
  const candidates = [
    model.example && `site/examples/${model.example}.html`,
    model.source && `site/examples/${basename(model.source)}`,
    `site/examples/${model.id}.html`,
    model.source,
  ].filter(Boolean);
  const path = candidates.find((p) => existsSync(join(repo, p)));
  return { path, html: exampleMarkup(repo, path).trimEnd(), name: basename(path, ".html") };
}

// One page. shell: { header, footer, head, codeBlock, exampleSource, searchForm, stacked, version }
export function renderPage(model, models, tree, shell, repo, cdn) {
  const root = "../../";
  const rel = related(model, models);
  const snippet = cdnSnippet(model, cdn);
  let demo = "";
  if (model.kind === "foundation" && model.source) {
    const ex = exampleFor(model, repo);
    demo = `<div class="s-example"><div class="s-preview s-preview--stack">${rewriteRefs(ex.html, root)}</div>${shell.exampleSource(ex.html)}</div>`;
  } else if (model.kind === "foundation") {
    demo = `<p>${model.blocks?.length ? "It defines these classes:" : "It styles elements and sets values; it defines no classes of its own."}</p>${
      model.blocks?.length
        ? `<ul class="dp-blocks">${model.blocks.map((b) => `<li><code>.${esc(b)}</code></li>`).join("")}</ul>`
        : ""
    }`;
  } else {
    const ex = exampleFor(model, repo);
    const src = rewriteRefs(ex.html, root);
    if (model.kind === "pattern") {
      const route = shell.routes.find((r) => r.id === model.id);
      const page = route ? `workflows/previews/${route.file}` : null;
      demo = page
        ? `<div class="s-example"><div class="dp-frame"><iframe title="${esc(model.title)}, live" src="${root}${page}" loading="lazy"></iframe></div>${shell.exampleSource(ex.html)}</div>`
        : `<div class="s-example"><p class="dp-full">This pattern is a whole page. <a href="${root}${model.live}">Open it full size</a>.</p>${shell.exampleSource(ex.html)}</div>`;
      if (route)
        demo += `<p class="dp-open"><a href="${root}workflows/${route.file}">Open the full page</a></p>`;
    } else if (model.id === "card") {
      demo = renderCardDemo(ex.html, (html) =>
        rewriteRefs(
          html.replaceAll('src="listing-photo.webp"', 'src="media/townhouse/exterior-480.webp"'),
          root,
        ),
      );
    } else if (hasComponentDemo(model.id)) {
      demo = renderComponentDemo(model.id, model.title, ex.html, (html) => rewriteRefs(html, root));
    } else {
      const cls = shell.stacked.has(ex.name) ? "s-preview s-preview--stack" : "s-preview";
      demo = `<div class="s-example"><div class="${cls}">${src}</div>${shell.exampleSource(ex.html)}</div>`;
    }
    if (model.id !== "card" && !hasComponentDemo(model.id))
      demo += `<p class="u-hint dp-note">${FILLER_NOTE}</p>`;
  }
  const weight = model.weight
    ? `${bytes(model.weight.css)} CSS, ${bytes(model.weight.js)} JS`
    : "Part of design.css";
  const list = (items) =>
    `<ul class="dp-list s-prose">${items.map((i) => `<li>${esc(i).replace(/`([^`]+)`/g, "<code>$1</code>")}</li>`).join("")}</ul>`;
  const note = (title, items) => (items?.length ? `<div><dt>${title}</dt><dd>${list(items)}</dd></div>` : "");
  const notes = [
    note("Usage", model.requirements),
    note("Options", model.customization),
    note("Limits", model.limitations),
  ].join("");
  const recipes = (model.recipes || [])
    .map(
      (r) =>
        `<details class="dp-more"><summary>Recipe: ${esc(r.title)}</summary>${r.note ? `<p class="s-prose">${esc(r.note)}</p>` : ""}${shell.codeBlock(r.markup, "html")}</details>`,
    )
    .join("");
  const crumb = `<nav class="u-breadcrumbs" aria-label="Where you are"><ol><li><a href="${root}">Home</a></li><li><a href="${root}docs/">Documentation</a></li><li><a aria-current="page">${esc(model.title)}</a></li></ol></nav>`;
  const needsMenu = /data-u-context-menu/.test(model.markup ?? "");
  const main = `<main id="main" class="s-main dp">
        <div class="s-contents-bar">
          <a class="u-button u-button--quiet" href="#s-contents" data-u-sheet-open="s-contents">Contents</a>
        </div>
        <article class="dp-page u-stack">
          ${crumb}
          <header class="dp-head u-stack">
            <h1 class="u-page-title">${esc(model.title)}<span class="u-dot" aria-hidden="true"></span></h1>
            <p class="u-lede">${esc(model.purpose)}</p>
            <dl class="dp-meta u-cluster">
              <div><dt>Maturity</dt><dd><span class="u-tag">${esc(model.maturity)}</span></dd></div>
              <div><dt>Added in</dt><dd>${esc(model.introduced)}</dd></div>
              <div><dt>Weight, gzip</dt><dd>${weight}</dd></div>
              <div><dt>Module</dt><dd>${esc(model.module)}</dd></div>
            </dl>
            ${model.section ? `<p class="dp-home"><a href="${root}components/#${model.section}">See it on the components page</a></p>` : ""}
          </header>
          ${guidanceSection(model, models, root)}
          <section class="dp-sec" aria-labelledby="dp-demo">
            <h2 id="dp-demo" class="s-h2">${model.kind === "foundation" ? "What it provides" : "Demo"}</h2>
            ${demo}
          </section>
          ${
            model.states?.length && model.id !== "card" && !hasComponentDemo(model.id)
              ? `<section class="dp-sec" aria-labelledby="dp-states"><h2 id="dp-states" class="s-h2">States</h2><ul class="dp-states u-cluster">${model.states.map((s) => `<li><code class="u-code">${esc(s)}</code></li>`).join("")}</ul></section>`
              : ""
          }
          <section class="dp-sec" aria-labelledby="dp-add">
            <h2 id="dp-add" class="s-h2">Add it</h2>
            <p class="s-prose">${model.dependencies.length ? "It needs" : "It loads with"} ${esc((model.dependencies.length ? model.dependencies : ["design.css"]).join(", "))}.</p>
            ${shell.codeBlock(snippet.code, "html")}
            ${snippet.notes.length ? `<p class="u-hint">Also needed, not on the CDN: ${snippet.notes.map(esc).join(", ")}.</p>` : ""}
          </section>
          ${
            notes
              ? `<section class="dp-sec" aria-labelledby="dp-details"><h2 id="dp-details" class="s-h2">Reference</h2>
            <dl class="dp-notes s-prose">${notes}</dl>
          </section>`
              : ""
          }
          ${recipes ? `<section class="dp-sec" aria-labelledby="dp-recipes"><h2 id="dp-recipes" class="s-h2">Recipes</h2>${recipes}</section>` : ""}
          ${
            model.verification
              ? `<section class="dp-sec" aria-labelledby="dp-tests"><h2 id="dp-tests" class="s-h2">Tests</h2><p class="s-prose">The checks that cover this ${model.kind}:</p><ul class="dp-tests u-stack s-prose">${model.verification.map(testItem).join("")}</ul></section>`
              : ""
          }
          ${
            rel.length
              ? `<section class="dp-sec" aria-labelledby="dp-related"><h2 id="dp-related" class="s-h2">Related</h2><ul class="dp-related u-cluster">${rel.map((r) => `<li><a href="${pageUrl(root, r.id)}">${esc(r.title)}</a></li>`).join("")}</ul></section>`
              : ""
          }
        </article>
        <div class="u-sheet s-contents" id="s-contents" aria-labelledby="s-contents-h">
          <header class="u-overlay__header"><h2 id="s-contents-h" class="u-overlay__title">Contents</h2></header>
          ${shell.searchForm(root, "sheet")}
          ${navHtml(tree, root, model.id)}
        </div>
      </main>`;
  return `<!doctype html>
<html lang="en" data-u-brand="uniform">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(model.title)} · Uniform Design</title>
    <meta name="description" content="${esc(model.purpose)}" />
    <link rel="stylesheet" href="${root}dist/design.css" />
    <link rel="stylesheet" href="${root}dist/uniform.css" />
    <link rel="stylesheet" href="${root}dist/widgets.css" />
    <link rel="stylesheet" href="${root}shell.css" />
    <link rel="stylesheet" href="${root}site.css" />
    <link rel="stylesheet" href="${root}docs-page.css" />
    <script src="${root}theme.js"></script>
    <link rel="icon" href="${root}favicon.svg" type="image/svg+xml" />
    ${shell.head(root)}
  <body class="u-root">
    <a class="u-skip" href="#main">Skip to content</a>
    ${shell.header(root)}
    <div class="s-layout u-shell-layout u-sidebar u-sidebar--fixed u-sidebar--roomy">
      <nav class="s-side" aria-label="Documentation pages">
        ${navHtml(tree, root, model.id)}
      </nav>
      ${main}
    </div>
    <p id="s-status" class="u-sr" role="status" aria-live="polite"></p>
    ${shell.footer(root, needsMenu)}
    ${model.id === "card" || hasComponentDemo(model.id) ? `<script type="module" src="${root}card-demo.js"></script>` : ""}
  </body>
</html>
`;
}

// The index: every entry, grouped like the sidebar. It is also the page without scripts.
export function renderIndex(models, tree, shell) {
  const root = "../";
  const li = (m) =>
    `<li><a class="dp-index__link" href="${pageUrl(root, m.id)}">${esc(m.title)}</a><span class="dp-index__purpose">${esc(m.purpose.split(/(?<=\.)\s/)[0])}</span></li>`;
  const groups = tree
    .map((g) => {
      const body = g.subs
        ? g.subs
            .filter((s) => s.items.length)
            .map(
              (s) =>
                `<h3 class="dp-index__sub">${s.label}</h3><ul class="dp-index u-grid">${s.items.map(li).join("")}</ul>`,
            )
            .join("")
        : `<ul class="dp-index u-grid">${g.items.map(li).join("")}</ul>`;
      const n = g.subs ? g.subs.reduce((a, s) => a + s.items.length, 0) : g.items.length;
      return `<section class="dp-sec" aria-labelledby="idx-${g.label.toLowerCase()}"><h2 id="idx-${g.label.toLowerCase()}" class="s-h2">${g.label} <span class="dp-count">${n}</span></h2>${body}</section>`;
    })
    .join("");
  return `<!doctype html>
<html lang="en" data-u-brand="uniform">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Documentation · Uniform Design</title>
    <meta name="description" content="Every foundation, component and pattern in Uniform Design, each with its own reference page." />
    <link rel="stylesheet" href="${root}dist/design.css" />
    <link rel="stylesheet" href="${root}dist/uniform.css" />
    <link rel="stylesheet" href="${root}shell.css" />
    <link rel="stylesheet" href="${root}site.css" />
    <link rel="stylesheet" href="${root}docs-page.css" />
    <script src="${root}theme.js"></script>
    <link rel="icon" href="${root}favicon.svg" type="image/svg+xml" />
    ${shell.head(root)}
  <body class="u-root">
    <a class="u-skip" href="#main">Skip to content</a>
    ${shell.header(root)}
    <main id="main" class="dp-wide u-shell-layout u-shell-main u-stack">
      <nav class="u-breadcrumbs" aria-label="Where you are"><ol><li><a href="${root}">Home</a></li><li><a aria-current="page">Documentation</a></li></ol></nav>
      <h1 class="u-page-title">Documentation<span class="u-dot" aria-hidden="true"></span></h1>
      <p class="u-lede">${models.length} reference pages. Each has a live demo, its HTML, how to add it, and the tests that cover it.</p>
      ${shell.searchForm(root, "page")}
      ${groups}
    </main>
    <p id="s-status" class="u-sr" role="status" aria-live="polite"></p>
    ${shell.footer(root, false)}
  </body>
</html>
`;
}

// The search index: reference pages, docs-home sections with no page of their own, and the tools.
export function searchIndex(models, homeSections, tools) {
  const records = models.map((m) => ({
    u: `docs/${m.id}/`,
    t: m.title,
    g:
      m.navGroup === "Foundations" || m.navGroup === "Patterns" || m.navGroup === "Visualizations"
        ? m.navGroup
        : "Components",
    d: m.purpose,
    k: `${m.id} ${m.keywords} ${(m.blocks ?? []).join(" ")}`.toLowerCase(),
    a: m.section ? `components/#${m.section}` : undefined,
  }));
  const hasPage = new Set(models.map((m) => m.section).filter(Boolean));
  for (const s of homeSections)
    if (!hasPage.has(s.id))
      records.push({
        u: `${s.page}#${s.id}`,
        t: s.title,
        g: "Guides",
        d: s.purpose,
        k: s.keywords.toLowerCase(),
      });
  for (const t of tools) records.push({ g: "Tools", ...t, k: t.k.toLowerCase() });
  return { version: 1, records };
}
