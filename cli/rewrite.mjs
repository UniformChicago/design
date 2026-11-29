// The rename engine behind migrate and doctor. Driven entirely by dist/renames.json.
//
// It rewrites a name only where the name can be nothing else:
//   classes      class="…" / class='…' / class={…}, :class, className=…, className:/class: string values,
//                Svelte class: directives, classList.add/remove/toggle/contains/replace arguments,
//                getElementsByClassName and setAttribute("class", …), selector strings passed to
//                querySelector(All)/closest/matches/locator/$/$$, and CSS selectors (.u-…) in stylesheets
//                and <style> blocks. Markup inside html`…` templates and JSX is covered by the attribute forms.
//   attributes   data-* attribute names in markup tags, dataset.* and dataset["…"], get/set/has/remove/
//                toggleAttribute("…") and [data-…] in selector strings and CSS selectors.
//   properties   --u-* custom property names anywhere in CSS, scripts and markup.
//   package      the old package name anywhere in text files.
//   files        renamed dist files in paths (href, src, import, @import).
// Everything else is reported, never changed: removed classes, old names outside a recognized context,
// and attributes with a common name (data-state, data-view …) that the element gives no sign of
// belonging to the kit.
import { basename, dirname, extname, resolve, sep } from "node:path";

const MARKUP = new Set([
  ".html",
  ".htm",
  ".astro",
  ".svelte",
  ".vue",
  ".njk",
  ".hbs",
  ".handlebars",
  ".liquid",
  ".ejs",
  ".erb",
  ".php",
  ".twig",
  ".jinja",
  ".mustache",
]);
const SCRIPT = new Set([".js", ".mjs", ".cjs", ".ts", ".mts", ".cts", ".jsx", ".tsx"]);
const STYLE = new Set([".css", ".scss", ".sass", ".less", ".pcss", ".postcss", ".styl"]);

export function fileKind(path) {
  const ext = extname(path).toLowerCase();
  if (MARKUP.has(ext)) return "markup";
  if (SCRIPT.has(ext)) return "script";
  if (STYLE.has(ext)) return "style";
  return "text";
}

const kebab = (camel) => camel.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

// Maps prepared once from dist/renames.json.
export function prepare(renames, { blocks = [] } = {}) {
  const attributes = new Map();
  const wildcards = [];
  for (const [from, to] of Object.entries(renames.attributes || {})) {
    if (from.endsWith("*")) wildcards.push({ from: from.slice(0, -1), to: to.slice(0, -1) });
    else attributes.set(from, to);
  }
  const customProperties = new Map();
  const looseProperties = new Map();
  for (const [from, to] of Object.entries(renames.customProperties || {}))
    (from.startsWith("--u-") ? customProperties : looseProperties).set(from, to);
  const maps = {
    classes: new Map(Object.entries(renames.classes || {})),
    toAttribute: new Map(Object.entries(renames.classToAttribute || {})),
    removed: new Set(renames.removedClasses || []),
    attributes,
    wildcards,
    customProperties,
    looseProperties,
    packages: new Map(Object.entries(renames.package || {})),
    events: new Map(Object.entries(renames.removedEvents || {})),
    globals: new Map(Object.entries(renames.movedGlobals || {})),
    strings: new Map(Object.entries(renames.removedStrings || {})),
    files: new Map(Object.entries(renames.files || {})),
  };
  // A one-word attribute (data-state, data-view, data-theme …) is common outside the kit; it is renamed
  // only where the element shows it belongs to the kit.
  // A word that names a kit block (data-calculator, u-calculator) counts as the kit's.
  const blockWords = new Set(blocks.map((b) => b.replace(/^u-/, "")));
  maps.common = (name) => /^data-[a-z]+$/.test(name) && !blockWords.has(name.slice(5));
  maps.renameAttribute = (name) => {
    if (maps.attributes.has(name)) return maps.attributes.get(name);
    for (const { from, to } of maps.wildcards) if (name.startsWith(from)) return to + name.slice(from.length);
    return null;
  };
  maps.oldNames = [
    ...maps.classes.keys(),
    ...maps.toAttribute.keys(),
    ...maps.removed,
    ...maps.attributes.keys(),
    ...maps.customProperties.keys(),
  ];
  return maps;
}

// ---- small scanners ---------------------------------------------------------------------------------

// Index just past the quoted string that opens at i, or -1. Template literals skip ${…} blocks.
function readQuoted(text, i) {
  const q = text[i];
  const limit = Math.min(text.length, i + 20000);
  for (let j = i + 1; j < limit; j++) {
    const c = text[j];
    if (c === "\\" && q !== '"' && q !== "'") j++;
    else if (c === "\\" && (q === '"' || q === "'")) j++;
    else if (c === "$" && text[j + 1] === "{") {
      const end = skipBraces(text, j + 1);
      if (end < 0) return -1;
      j = end - 1;
    } else if (c === q) return j + 1;
  }
  return -1;
}

// Index just past the brace block that opens at i, or -1. Strings inside are skipped.
function skipBraces(text, i) {
  let depth = 0;
  const limit = Math.min(text.length, i + 20000);
  for (let j = i; j < limit; j++) {
    const c = text[j];
    if (c === '"' || c === "'" || c === "`") {
      const end = readQuoted(text, j);
      if (end < 0) return -1;
      j = end - 1;
    } else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return j + 1;
  }
  return -1;
}

// Index just past the call's closing parenthesis (the "(" is at i), or -1.
function skipParens(text, i) {
  let depth = 0;
  const limit = Math.min(text.length, i + 5000);
  for (let j = i; j < limit; j++) {
    const c = text[j];
    if (c === '"' || c === "'" || c === "`") {
      const end = readQuoted(text, j);
      if (end < 0) return -1;
      j = end - 1;
    } else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return j + 1;
  }
  return -1;
}

// String literals between from and to: [{ start, end }] of their contents.
function literals(text, from, to) {
  const out = [];
  for (let j = from; j < to; j++) {
    const c = text[j];
    if (c === '"' || c === "'" || c === "`") {
      const end = readQuoted(text, j);
      if (end < 0 || end > to) break;
      out.push({ start: j + 1, end: end - 1 });
      j = end - 1;
    }
  }
  return out;
}

const CLASS_TOKEN = /(?<![\w$.-])u-[A-Za-z0-9_-]*[A-Za-z0-9_](?![\w-])/g;
// A class in a selector, compound or tag-qualified (.foo.u-x, nav.u-x); quoted parts are masked first.
const SELECTOR_CLASS = /\.(u-[A-Za-z0-9_-]*[A-Za-z0-9_])(?![\w-])/g;
const SELECTOR_ATTRIBUTE = /\[\s*(data-[\w-]*[\w])(?=\s*[\]=~|^$*])/g;
const CUSTOM_PROPERTY = /(?<![\w-])--u-[\w-]*[\w](?![\w-])/g;

// ---- the engine -------------------------------------------------------------------------------------

// context: { abs, kitDirs } — the file's real path and the real paths of folders holding a copy of the
// kit, so a relative reference into such a folder counts as the kit's.
export function rewrite(text, path, maps, context = {}) {
  const kind = fileKind(path);
  const edits = [];
  const notes = [];
  const classTokens = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
  const lineOf = (index) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  const edit = (start, end, to, type, from) =>
    edits.push({ start, end, to, type, from: from ?? text.slice(start, end) });
  const note = (index, type, name, message) => notes.push({ line: lineOf(index), type, name, message });
  // Static class attributes of markup tags, by the start of their value: the tag can take a new attribute.
  const staticClass = new Map();
  const kitFile = /(?<![\w-])(?:u-[a-z]|data-u-)|Uniform[A-Z]/.test(text);

  // A class name inside a class context.
  const classAt = (start, token, region) => {
    classTokens.push({ line: lineOf(start), token });
    if (maps.classes.has(token)) {
      // A rename may name several classes ("u-icon-button u-icon-button--overlay u-viewer__close").
      // Class lists take them space-separated, a selector compounds them (.a.b.c), and a call that
      // takes one token at a time (classList.add, class:name) is left for the adopter.
      const parts = maps.classes.get(token).split(/\s+/);
      if (parts.length === 1) edit(start, start + token.length, parts[0], "class");
      else if (!region) edit(start, start + token.length, parts.join("."), "class");
      else if (region.single)
        note(
          start,
          "review",
          token,
          `${token} is now ${parts.join(" ")}; this call takes one class at a time`,
        );
      else {
        // Tokens the value already has (or an earlier rename here added) are not repeated.
        region.emitted ??= new Set(
          [...text.slice(region.start, region.end).matchAll(CLASS_TOKEN)]
            .map((m) => m[0])
            .filter((t) => !maps.classes.has(t)),
        );
        const fresh = parts.filter((p) => !region.emitted.has(p));
        for (const p of parts) region.emitted.add(p);
        if (fresh.length) edit(start, start + token.length, fresh.join(" "), "class");
        else {
          // Drop the token with one neighboring space.
          let from = start;
          let to = start + token.length;
          if (/\s/.test(text[to] ?? "")) to++;
          else if (from > region.start && /\s/.test(text[from - 1])) from--;
          edit(from, to, "", "class", token);
        }
      }
    } else if (maps.removed.has(token))
      note(
        start,
        "removed",
        token,
        `${token} was removed in 1.0 and has no replacement; see removedClasses in dist/renames.json and the upgrade notes`,
      );
    else if (maps.toAttribute.has(token)) {
      const [attribute, value] = maps.toAttribute.get(token);
      const tag = region && staticClass.get(region.start);
      if (tag && !tag.attributes.has(attribute)) {
        // Remove the token with one neighboring space; the tag gets the attribute instead.
        let from = start;
        let to = start + token.length;
        if (/\s/.test(text[to] ?? "")) to++;
        else if (from > region.start && /\s/.test(text[from - 1])) from--;
        edit(from, to, "", "class", token);
        edit(tag.insertAt, tag.insertAt, ` ${attribute}="${value}"`, "attribute", token);
        tag.attributes.add(attribute);
      } else
        note(
          start,
          "review",
          token,
          `${token} is now ${attribute}="${value}"; set the attribute instead of the class`,
        );
    }
  };
  const classRegion = (start, end, single = false) => {
    const region = { start, end, single };
    for (const m of text.slice(start, end).matchAll(CLASS_TOKEN)) classAt(start + m.index, m[0], region);
  };
  const attributeName = (start, name, inKitContext, form) => {
    const to = maps.renameAttribute(name);
    if (!to) return;
    if (maps.common(name) && !inKitContext) {
      if (kitFile)
        note(
          start,
          "review",
          name,
          `${name} is now ${to} where the kit reads it; left unchanged because nothing here ties it to the kit`,
        );
      return;
    }
    if (form === "camel")
      edit(start, start + camel(name.slice(5)).length, camel(to.slice(5)), "attribute", name);
    else edit(start, start + name.length, to, "attribute", name);
  };
  const selectorRegion = (start, end) => {
    const body = text.slice(start, end);
    const kitSelector = /(?<![\w-])\.u-[a-z]|\[\s*data-u-/.test(body);
    const masked = body.replace(/"[^"]*"|'[^']*'|url\([^)]*\)/g, (q) => " ".repeat(q.length));
    for (const m of masked.matchAll(SELECTOR_CLASS)) classAt(start + m.index + 1, m[1], null);
    for (const m of body.matchAll(SELECTOR_ATTRIBUTE)) {
      const at = start + m.index + m[0].indexOf(m[1]);
      const theme =
        m[1] === "data-theme" && /^\s*=\s*["']?(light|dark)\b/.test(body.slice(m.index + m[0].length));
      attributeName(at, m[1], kitSelector || theme);
    }
  };

  // 1. Markup tags: data-* attribute names, and where a class can become an attribute.
  if (kind === "markup" || kind === "script") {
    const TAG = /<([a-zA-Z][\w:-]*)(?=[\s/>])/g;
    for (const m of text.matchAll(TAG)) {
      const tagName = m[1].toLowerCase();
      // Read attributes up to the closing ">", skipping quoted values and ${…} blocks.
      const attrs = [];
      let j = m.index + m[0].length;
      let classValue = null;
      while (j < text.length && j - m.index < 20000) {
        const c = text[j];
        if (c === ">") break;
        if (c === "<") break;
        if (/\s|\//.test(c)) {
          j++;
          continue;
        }
        if (c === "$" && text[j + 1] === "{") {
          const end = skipBraces(text, j + 1);
          if (end < 0) break;
          j = end;
          continue;
        }
        if (c === "{") {
          const end = skipBraces(text, j);
          if (end < 0) break;
          j = end;
          continue;
        }
        const name = /^[^\s=>/"'`{]+/.exec(text.slice(j, j + 200));
        if (!name) {
          j++;
          continue;
        }
        const nameStart = j;
        j += name[0].length;
        let value = null;
        const eq = /^\s*=\s*/.exec(text.slice(j, j + 50));
        if (eq) {
          j += eq[0].length;
          const q = text[j];
          if (q === '"' || q === "'" || q === "`") {
            const end = readQuoted(text, j);
            if (end < 0) break;
            value = { start: j + 1, end: end - 1 };
            j = end;
          } else if (q === "{") {
            const end = skipBraces(text, j);
            if (end < 0) break;
            value = { start: j + 1, end: end - 1, expression: true };
            j = end;
          } else {
            const bare = /^[^\s>]+/.exec(text.slice(j, j + 500));
            if (bare) {
              value = { start: j, end: j + bare[0].length };
              j += bare[0].length;
            }
          }
        }
        attrs.push({ name: name[0], start: nameStart, value, end: j });
        if (name[0] === "class" && value && !value.expression) classValue = attrs.at(-1);
      }
      if (text[j] !== ">" && !(text[j] === "/" && text[j + 1] === ">")) continue;
      const names = new Set(attrs.map((a) => a.name));
      const valueOf = (a) => (a.value ? text.slice(a.value.start, a.value.end) : "");
      const kitTag =
        attrs.some(
          (a) => /^(?:class|className|:class)$/.test(a.name) && /(?<![\w-])u-[a-z]/.test(valueOf(a)),
        ) || attrs.some((a) => a.name.startsWith("data-u-"));
      if (classValue && !valueOf(classValue).includes("${"))
        staticClass.set(classValue.value.start, { insertAt: classValue.end, attributes: names });
      for (const a of attrs) {
        if (!a.name.startsWith("data-")) continue;
        const theme =
          a.name === "data-theme" &&
          (tagName === "html" || tagName === "body" || /^(light|dark)$/.test(valueOf(a).trim()));
        attributeName(a.start, a.name, kitTag || theme);
      }
    }
  }

  // 2. Class attributes and properties (markup, html`` templates, JSX, string HTML, className = …).
  if (kind !== "style" && kind !== "text") {
    // Not after ?, & or / so a URL query such as ?class=… is left alone.
    const ATTR = /(?<![\w$?&/-])(?:v-bind:|:)?(?:class|className|class:list)\s*(?:={1,3}|\+=)\s*/g;
    for (const m of text.matchAll(ATTR)) {
      const at = m.index + m[0].length;
      const c = text[at];
      if (c === '"' || c === "'" || c === "`") {
        const end = readQuoted(text, at);
        if (end > 0) classRegion(at + 1, end - 1);
      } else if (c === "{") {
        const end = skipBraces(text, at);
        if (end > 0) for (const lit of literals(text, at + 1, end - 1)) classRegion(lit.start, lit.end);
      } else {
        const bare = /^[\w-]+/.exec(text.slice(at, at + 200));
        if (bare && /^u-/.test(bare[0]) && kind === "markup") classRegion(at, at + bare[0].length);
      }
    }
    // Object keys: { className: "…" }, h("div", { class: "…" }).
    for (const m of text.matchAll(/(?<![\w$-])(?:className|class)\s*:\s*(?=["'`])/g)) {
      const at = m.index + m[0].length;
      const end = readQuoted(text, at);
      if (end > 0) classRegion(at + 1, end - 1);
    }
    // Svelte: class:u-name={…}
    for (const m of text.matchAll(/(?<![\w$-])class:(u-[A-Za-z0-9_-]*[A-Za-z0-9_])(?=[\s=/>])/g))
      classAt(m.index + 6, m[1], { start: m.index + 6, end: m.index + 6 + m[1].length, single: true });
    // classList calls, getElementsByClassName and setAttribute("class", …).
    for (const m of text.matchAll(
      /\bclassList\s*\.\s*(?:add|remove|toggle|contains|replace)\s*(?=\()|\bgetElementsByClassName\s*(?=\()|\bsetAttribute\s*(?=\(\s*["']class["'])/g,
    )) {
      const open = m.index + m[0].length;
      const end = skipParens(text, open);
      if (end > 0)
        for (const lit of literals(text, open, end))
          if (text.slice(lit.start, lit.end) !== "class")
            classRegion(lit.start, lit.end, m[0].startsWith("classList"));
    }
    // Selector strings.
    for (const m of text.matchAll(
      /(?:\b(?:querySelector|querySelectorAll|closest|matches|webkitMatchesSelector|locator)|(?<![\w$.])\$\$?)\s*(?=\()/g,
    )) {
      const open = m.index + m[0].length;
      const end = skipParens(text, open);
      if (end > 0) for (const lit of literals(text, open, end)) selectorRegion(lit.start, lit.end);
    }
    // dataset.name, dataset["name"] and the attribute methods.
    for (const m of text.matchAll(/\.dataset\s*\.\s*([A-Za-z_$][\w$]*)/g)) {
      const name = `data-${kebab(m[1])}`;
      const at = m.index + m[0].length - m[1].length;
      attributeName(at, name, false, "camel");
    }
    for (const m of text.matchAll(/\.dataset\s*\[\s*(["'])([\w$]+)\1/g)) {
      const name = `data-${kebab(m[2])}`;
      attributeName(m.index + m[0].length - m[2].length - 1, name, false, "camel");
    }
    for (const m of text.matchAll(
      /\b(?:get|set|has|remove|toggle)Attribute(?:NS)?\s*\(\s*(["'])(data-[\w-]*[\w])\1/g,
    ))
      attributeName(m.index + m[0].length - m[2].length - 1, m[2], false);
  }

  // 3. CSS selectors in stylesheets and <style> blocks.
  const styleRanges = [];
  if (kind === "style") styleRanges.push({ start: 0, end: text.length });
  if (kind === "markup")
    for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
      styleRanges.push({ start: m.index + m[0].indexOf(">") + 1, end: m.index + m[0].length - 8 });
  for (const range of styleRanges) {
    const css = text.slice(range.start, range.end);
    // Selectors are the text before each "{" back to the previous "{", "}" or ";".
    for (const m of css.matchAll(/[^{};]+(?=\{)/g)) {
      if (/^\s*@/.test(m[0]) && !/^\s*@(?:media|supports|container|layer|scope)\b/.test(m[0])) continue;
      selectorRegion(range.start + m.index, range.start + m.index + m[0].length);
    }
  }

  // 4. Custom properties anywhere (but not in plain text files).
  if (kind !== "text")
    for (const m of text.matchAll(CUSTOM_PROPERTY))
      if (maps.customProperties.has(m[0]))
        edit(m.index, m.index + m[0].length, maps.customProperties.get(m[0]), "property");

  // 5. Renamed dist files, only in references to the kit: through its package name, a design/ folder,
  // or a relative path into a folder that holds a copy of the kit.
  const kitReference = (ref) => {
    if (/@uniform(?:chicago)?\/design\b/.test(ref) || /(?:^|\/)design\//.test(ref)) return true;
    if (!context.abs || !context.kitDirs?.length || /^[a-z]+:|^\//i.test(ref)) return false;
    const target = resolve(dirname(context.abs), ref);
    return context.kitDirs.some((dir) => target.startsWith(dir + sep));
  };
  if (kind !== "text")
    for (const [from, to] of maps.files) {
      const re = new RegExp(`(?<=[/"'(\\s=]|^)${escape(from)}(?=["')?#\\s]|$)`, "gm");
      for (const m of text.matchAll(re)) {
        const before = /[^"'(\s=]*$/.exec(text.slice(Math.max(0, m.index - 300), m.index))[0];
        if (!kitReference(before + from)) continue;
        if (new RegExp(`(?<![\\w-])${escape(to)}(?![\\w-])`).test(text) && basename(to) !== basename(from))
          note(
            m.index,
            "review",
            from,
            `${from} is part of ${to} in 1.0 and this file already loads ${to}; remove this reference`,
          );
        else edit(m.index, m.index + m[0].length, to, "file");
      }
    }

  // 6. The package name.
  for (const [from, to] of maps.packages)
    for (const m of text.matchAll(new RegExp(`(?<![\\w@.-])${escape(from)}(?![\\w-])`, "g")))
      edit(m.index, m.index + from.length, to, "package");

  // Apply: sort, drop overlaps, build the output.
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const applied = [];
  let cursor = -1;
  for (const e of edits) {
    const last = applied.at(-1);
    if (last && last.start === e.start && last.end === e.end && last.to === e.to) continue;
    if (e.start < cursor) continue;
    applied.push(e);
    cursor = Math.max(cursor, e.end);
  }
  let out = "";
  let at = 0;
  for (const e of applied) {
    out += text.slice(at, e.start) + e.to;
    at = e.end;
  }
  out += text.slice(at);

  // Old names left outside any recognized context are reported, never changed.
  const covered = (index) => applied.some((e) => e.start <= index && index < Math.max(e.end, e.start + 1));
  const noted = new Set(notes.map((n) => `${n.line}:${n.name}`));
  if (kind !== "text")
    for (const name of maps.oldNames) {
      if (maps.common(name) && !kitFile) continue;
      if (maps.looseProperties.has(name)) continue;
      for (const m of text.matchAll(new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`, "g"))) {
        if (covered(m.index)) continue;
        const line = lineOf(m.index);
        if (noted.has(`${line}:${name}`)) continue;
        noted.add(`${line}:${name}`);
        const removed = maps.removed.has(name);
        notes.push({
          line,
          type: removed ? "removed" : "review",
          name,
          message: removed
            ? `${name} was removed in 1.0 and has no replacement; see removedClasses in dist/renames.json`
            : `${name} appears outside a recognized class, attribute or property context; check it by hand (1.0 name: ${
                maps.classes.get(name) ??
                maps.renameAttribute(name) ??
                maps.customProperties.get(name) ??
                (maps.toAttribute.get(name) || []).join("=")
              })`,
        });
      }
    }
  // Custom properties without the --u- prefix (--progress) are too common to rename; flag them where the
  // file also uses the component they belonged to.
  if (kind !== "text")
    for (const [name, to] of maps.looseProperties)
      if (/(?<![\w-])u-slider/.test(text))
        for (const m of text.matchAll(new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`, "g")))
          note(
            m.index,
            "review",
            name,
            `${name} is now ${to} on the slider; rename it if it is the kit's property`,
          );

  // Events, globals and strings cannot be rewritten safely (a listener's detail or a call's shape may
  // differ), so each use is reported with its replacement.
  if (kind !== "style") {
    const reportUses = (names, pattern, type, message) => {
      for (const [name, to] of names)
        for (const m of text.matchAll(pattern(escape(name)))) note(m.index, type, name, message(name, to));
    };
    reportUses(
      maps.events,
      (name) => new RegExp(`(?<![\\w:.-])${name}(?![\\w-])`, "g"),
      "removed-api",
      (name, to) => `the ${name} event was removed in 1.0; listen for ${to} instead (see the upgrade notes)`,
    );
    reportUses(
      maps.globals,
      (name) => new RegExp(`(?<![\\w$.])${name.replace(/\\\./g, "\\s*\\??\\.\\s*")}(?![\\w$])`, "g"),
      "moved-api",
      (name, to) => `${name} moved to ${to}; load map-list.js first and call the new name`,
    );
    reportUses(
      maps.strings,
      (name) => new RegExp(`(?<![\\w.-])${name}(?![\\w-])`, "g"),
      "removed-api",
      (name, why) => `the string ${name} was removed in 1.0 (${why}); drop it from your strings`,
    );
  }

  notes.sort((a, b) => a.line - b.line);
  return {
    text: out,
    changes: applied.map((e) => ({ line: lineOf(e.start), type: e.type, from: e.from, to: e.to })),
    notes,
    classTokens,
  };
}
