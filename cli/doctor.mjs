// design doctor [paths…] [--json] [--ignore <glob>]…
// A static scan of an adopter project. It reads files and prints findings; it never sends anything anywhere.
import { existsSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { collect, displayPath, ignored, isKitCopy, readText } from "./files.mjs";
import { prepare, rewrite } from "./rewrite.mjs";
import { MARKUP_FILE, NEEDS_SCRIPT, tokenPattern } from "./triggers.mjs";
import { catalog, entries, knownBlocks, knownClasses, parseDependency, pkg, renames } from "./kit.mjs";

const MIGRATE = "npx @uniformchicago/design migrate --write";

const GROUPS = {
  "old-name": "Pre-1.0 names",
  removed: "Removed classes",
  review: "Old names to check by hand",
  "removed-api": "Removed events and strings",
  "moved-api": "Moved globals",
  "unknown-class": "Unknown u-* classes",
  "missing-include": "Missing stylesheets and scripts",
  "missing-setup": "Missing setup calls",
  "map-provider": "Map provider",
  "map-attribution": "Map attribution",
  "map-csp": "Content Security Policy for the map",
  "duplicate-id": "Duplicate ids",
  package: "Package",
  "kit-copy": "Copies of the kit",
  look: "Look after upgrading",
  skipped: "Not scanned",
};

// Parses "a b; c d" into Map(directive -> [sources]).
export function parsePolicy(text) {
  const policy = new Map();
  for (const part of text.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name && !policy.has(name.toLowerCase())) policy.set(name.toLowerCase(), sources);
  }
  return policy;
}

const FALLBACK = {
  "worker-src": ["worker-src", "child-src", "script-src", "default-src"],
  "connect-src": ["connect-src", "default-src"],
  "img-src": ["img-src", "default-src"],
  "script-src": ["script-src", "default-src"],
  "style-src": ["style-src", "default-src"],
  "font-src": ["font-src", "default-src"],
};

// Whether a policy allows a source for a directive (following CSP's fallback order).
export function allows(policy, directive, source) {
  const chain = FALLBACK[directive] || [directive, "default-src"];
  const name = chain.find((d) => policy.has(d));
  if (!name) return true; // nothing restricts it
  const list = policy.get(name);
  // "*" matches any http(s) or same-origin URL, but not blob:, data: or keywords other than 'self'.
  if (list.includes("*") && (source === "'self'" || !/^'|^(blob|data|filesystem):$/.test(source)))
    return true;
  if (list.includes(source)) return true;
  const url = /^(https?):\/\/(.+)$/.exec(source);
  if (url) {
    if (list.includes(`${url[1]}:`)) return true;
    return list.some((s) => {
      const wild = /^(?:(https?):\/\/)?\*\.(.+)$/.exec(s);
      return wild && (!wild[1] || wild[1] === url[1]) && url[2].endsWith(`.${wild[2]}`);
    });
  }
  return false;
}

// The same-origin scripts an HTML page loads: relative <script src> values, without query or fragment.
// Absolute, root-relative and protocol-relative URLs, data: and blob: sources are never followed.
export function localScripts(html) {
  const found = [];
  for (const m of html.matchAll(/<script\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const src = (m[1] ?? m[2]).trim().replace(/[?#].*$/, "");
    if (!src || src.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(src)) continue;
    found.push(src);
  }
  return found;
}

// Whether a file sits in a copy of the kit (behaviors/ and vendor/ folders included): any folder above it,
// up to the working folder, holds the kit's files.
function inKitCopy(file, cwd) {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) {
    if (isKitCopy(dir)) return true;
    if (dir === cwd) break;
  }
  return false;
}

// The local files a page or stylesheet refers to: { ref, index } for src, srcset, poster, <link href>,
// <a href> to a file with an extension, and url() in CSS. Absolute, root-relative, protocol-relative,
// fragment-only, template and data/blob/mailto references belong to the server or the network, so they are
// not followed.
export function localResources(text, file) {
  const found = [];
  const add = (ref, index) => {
    ref = ref.trim().replace(/[?#].*$/, "");
    if (!ref || ref.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(ref) || /[{}<>$]/.test(ref)) return;
    if (ref.endsWith("/")) return;
    found.push({ ref, index });
  };
  if (/\.html?$/i.test(file)) {
    for (const m of text.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*>/gi)) {
      const tag = m[1].toLowerCase();
      for (const a of m[0].matchAll(/\s(src|href|poster|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
        const name = a[1].toLowerCase();
        const value = a[2] ?? a[3];
        const at = m.index + a.index;
        if (name === "srcset")
          for (const part of value.split(",")) add(part.trim().split(/\s+/)[0] || "", at);
        else if (name === "href" && tag === "a") {
          if (/\.[a-z0-9]{1,6}(?:[?#]|$)/i.test(value)) add(value, at);
        } else add(value, at);
      }
    }
  }
  if (/\.(html?|css)$/i.test(file))
    for (const m of text.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)) add(m[2], m.index);
  return found;
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const newer = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
};

export const bumpCommand = () => `npm install --save-exact github:UniformChicago/design#v${pkg().version}`;

// The kit's dependency entries whose version is older than this command line.
export function kitPins(texts, maps) {
  const pins = [];
  const current = pkg().version.split(".").map(Number);
  for (const t of texts) {
    if (basename(t.rel) !== "package.json") continue;
    let json;
    try {
      json = JSON.parse(t.text);
    } catch {
      continue;
    }
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"])
      for (const [name, spec] of Object.entries(json[field] || {})) {
        if (name !== pkg().name && !maps.packages.has(name)) continue;
        const m = /(?:#v?|@|^[~^=v]*)(\d+)\.(\d+)\.(\d+)/.exec(String(spec));
        if (!m) continue;
        const version = [m[1], m[2], m[3]].map(Number);
        if (!newer(current, version)) continue;
        const index = t.text.indexOf(`"${name}"`);
        pins.push({
          file: t.rel,
          line: lineOf(t.text, Math.max(0, index)),
          name,
          spec,
          version: version.join("."),
        });
      }
  }
  return pins;
}

// One warning when a project that was on 0.3.x sets neither a brand nor a mode on its pages.
export function lookFinding(texts, wasPre) {
  if (!wasPre) return null;
  if (texts.some((t) => /\bdata-u-brand\b|\bdata-u-theme\b|\bdata-theme\b/.test(t.text))) return null;
  const page =
    texts.find((t) => /<html\b/i.test(t.text)) ||
    texts.find((t) => basename(t.rel) === "package.json") ||
    texts[0];
  if (!page) return null;
  const at = page.text.search(/<html\b/i);
  return {
    file: page.rel,
    line: at >= 0 ? lineOf(page.text, at) : 1,
    message:
      "1.0 starts in the neutral brand and follows the device's light or dark setting; no page here sets data-u-brand or data-u-theme, so it will look different from 0.3.x",
    fix: 'to keep the 0.3.x look, put data-u-brand="uniform" (and data-u-theme="dark" for a dark page) on <html> and link uniform.css after design.css',
  };
}

export function scan(paths, { cwd, ignore = [] }) {
  const maps = prepare(renames(), { blocks: [...knownBlocks()] });
  const known = knownClasses();
  const oldClass = (t) => maps.classes.has(t) || maps.removed.has(t) || maps.toAttribute.has(t);
  const { files, kitCopies, skipped } = collect(paths, { cwd, ignore });
  const kitDirs = kitCopies.map((k) => k.path);
  const findings = [];
  const add = (kind, severity, file, line, message, fix) =>
    findings.push({ kind, severity, file, line, message, fix });
  const texts = [];
  const tokens = []; // { token, file, line }
  // Scripts that a scanned page loads from its own folder are scanned too (read-only), so a setup call in
  // main.js counts for the page that loads it. The kit's own files are not followed.
  const queue = [...files];
  const queued = new Set(files.map((f) => f.path));
  while (queue.length) {
    const file = queue.shift();
    const text = readText(file.path);
    if (text === null) {
      add(
        "skipped",
        "note",
        file.rel,
        1,
        "not scanned: binary or not valid UTF-8",
        "convert it to UTF-8 to have it checked",
      );
      continue;
    }
    texts.push({ ...file, text });
    for (const { ref, index } of localResources(text, file.path)) {
      let target;
      try {
        target = resolve(dirname(file.path), decodeURI(ref));
      } catch {
        continue;
      }
      if (!existsSync(target))
        add(
          "missing-resource",
          "error",
          file.rel,
          lineOf(text, index),
          `${ref} does not exist (resolved from ${displayPath(cwd, dirname(file.path))})`,
          "restore the file, fix the path, or remove the reference",
        );
    }
    if (/\.html?$/i.test(file.path))
      for (const src of localScripts(text)) {
        const abs = resolve(dirname(file.path), src);
        let real;
        try {
          if (!existsSync(abs)) continue;
          real = realpathSync(abs);
          if (!statSync(real).isFile() || statSync(real).size > 2_000_000) continue;
        } catch {
          continue;
        }
        const rel = displayPath(cwd, real);
        if (
          queued.has(real) ||
          !/\.m?js$/i.test(real) ||
          ignored(relative(cwd, real), ignore) ||
          inKitCopy(real, cwd)
        )
          continue;
        queued.add(real);
        queue.push({ path: real, rel });
      }
    const result = rewrite(text, file.rel, maps, { abs: file.path, kitDirs });
    for (const c of result.changes)
      add(
        "old-name",
        "error",
        file.rel,
        c.line,
        `${c.from || "(class)"} is now ${c.to || "an attribute"} (${c.type})`,
        MIGRATE,
      );
    for (const n of result.notes)
      add(
        n.type,
        n.type === "removed" || n.type === "removed-api" ? "error" : "warning",
        file.rel,
        n.line,
        n.message,
        n.type === "removed"
          ? "rebuild the part without it (CHANGELOG, Upgrading from 0.3.x)"
          : n.type === "removed-api"
            ? "use the replacement named above (CHANGELOG, Upgrading from 0.3.x, step 9)"
            : "check it by hand",
      );
    for (const t of result.classTokens) tokens.push({ ...t, file: file.rel });
  }
  for (const k of skipped)
    add("skipped", "note", k.rel, 1, `not scanned: ${k.reason}`, "scan the target folder directly");
  for (const k of kitCopies)
    if (k.name !== pkg().name)
      add(
        "kit-copy",
        "warning",
        k.rel,
        1,
        `${k.rel}/ holds a pre-1.0 copy of the kit (${k.name}); it was not scanned`,
        "replace it with the 1.0 dist/ files (re-run your copy or sync step after upgrading)",
      );

  // Unknown classes.
  const reported = new Set();
  for (const t of tokens) {
    if (known.has(t.token) || oldClass(t.token)) continue;
    const key = `${t.file}:${t.line}:${t.token}`;
    if (reported.has(key)) continue;
    reported.add(key);
    add(
      "unknown-class",
      "error",
      t.file,
      t.line,
      `${t.token} is not a class in the catalog`,
      "use a catalog class (npx @uniformchicago/design add --list) or a name outside the u- prefix",
    );
  }

  // Which catalog entries the project uses, and whether their files are loaded.
  const all = texts.map((t) => t.text).join("\n");
  const used = new Set(tokens.map((t) => t.token));
  const usesBlock = (block) =>
    [...used].some((t) => t === block || t.startsWith(`${block}__`) || t.startsWith(`${block}--`));
  const firstUse = (entry) => {
    if (entry.at) return entry.at;
    if (entry.kind !== "pattern")
      for (const t of tokens)
        if (
          (entry.blocks || []).some(
            (b) => t.token === b || t.token.startsWith(`${b}__`) || t.token.startsWith(`${b}--`),
          )
        )
          return t;
    const marker = entry.integration?.global?.split(".")[0];
    const markers = [entry.marker, marker].flat().filter(Boolean);
    for (const t of texts) {
      const m = (
        markers.length
          ? new RegExp(markers.map((x) => tokenPattern(x).source).join("|"))
          : new RegExp(`data-u-${entry.id}\\b`)
      ).exec(t.text);
      if (m) return { file: t.rel, line: lineOf(t.text, m.index) };
    }
    return null;
  };
  const isUsed = (entry) => {
    if (entry.kind === "pattern") {
      // A pattern is recognised only by what defines it: its marker (an attribute or element), or the
      // global its integration calls. A class it shares with other entries (u-toolbar, u-form-footer)
      // never makes a page that pattern. A pattern with a null marker is never attributed.
      const markers = [entry.marker, entry.integration?.global?.split(".")[0]].flat().filter(Boolean);
      return markers.some((m) => tokenPattern(m).test(all));
    }
    if (entry.integration) {
      const marker = entry.integration.global?.split(".")[0];
      return new RegExp(`data-u-${entry.id}\\b${marker ? `|\\b${marker}\\b` : ""}`).test(all);
    }
    return (entry.blocks || []).some(usesBlock);
  };
  const references = (file) => {
    // A behavior file is also loaded by interactions.js, which holds every part.
    if (file.startsWith("behaviors/"))
      return (
        /(?<![\w.-])interactions\.js(?![\w-])/.test(all) ||
        new RegExp(`(?<![\\w.-])${file.replace(/[.]/g, "\\.")}(?![\\w-])`).test(all)
      );
    const alternatives = file === "design.css" ? ["design.css", "design.embed.css", "core.css"] : [file];
    return alternatives.some((f) =>
      new RegExp(`(?<![\\w.-])${basename(f).replace(/[.]/g, "\\.")}(?![\\w-])`).test(all),
    );
  };
  const usedEntries = entries().filter((e) => e.kind !== "foundation" && e.dependencies && isUsed(e));
  const missing = new Map(); // file -> [entry ids]
  const calls = new Map();
  for (const entry of usedEntries)
    for (const dep of entry.dependencies.map(parseDependency)) {
      if (dep.type === "file" && !dep.condition && !references(dep.file))
        missing.set(dep.file, [...(missing.get(dep.file) || []), entry]);
      if (dep.type === "call") {
        // UniformInteractions.mount(…) also counts as UniformInteractions?.mount(…).
        const name = dep.call
          .replace(/\(.*$/, "")
          .split(".")
          .map((part) => part.replace(/[$]/g, "\\$&"))
          .join("\\s*\\??\\.\\s*");
        if (!new RegExp(`\\b${name}\\s*\\(`).test(all))
          calls.set(dep.call, [...(calls.get(dep.call) || []), entry]);
      }
    }
  // Markup that needs a script, keyed on the kit attribute: the part (or format.js) must be loaded, either
  // on its own or through interactions.js, which holds every part. Entries already reported above are not
  // repeated.
  for (const row of NEEDS_SCRIPT) {
    if (missing.has(row.file) || references(row.file)) continue;
    const pattern = tokenPattern(row.attribute);
    for (const t of texts) {
      if (!MARKUP_FILE.test(t.rel)) continue;
      const m = pattern.exec(t.text);
      if (!m) continue;
      missing.set(row.file, [
        { id: row.attribute, hint: row.entry, at: { file: t.rel, line: lineOf(t.text, m.index) } },
      ]);
      break;
    }
  }
  for (const [file, users] of missing) {
    const at = firstUse(users[0]) || { file: ".", line: 1 };
    const kind = file.endsWith(".css") ? "stylesheet" : file.endsWith(".svg") ? "icon sprite" : "script";
    add(
      "missing-include",
      "error",
      at.file,
      at.line,
      `${users.map((u) => u.id).join(", ")} need${users.length === 1 ? "s" : ""} the ${kind} ${file}, and nothing loads it`,
      `load ${file} (npx @uniformchicago/design add ${users[0].hint || users[0].id} prints the lines)`,
    );
  }
  for (const [call, users] of calls) {
    const at = firstUse(users[0]) || { file: ".", line: 1 };
    add(
      "missing-setup",
      "warning",
      at.file,
      at.line,
      `${users.map((u) => u.id).join(", ")} expect${users.length === 1 ? "s" : ""} ${call}`,
      `call ${call} once the page has loaded`,
    );
  }

  // Map setup, from the pattern's integration contract.
  for (const entry of usedEntries.filter((e) => e.integration?.csp)) {
    const at = firstUse(entry) || { file: ".", line: 1 };
    const required = parsePolicy(entry.integration.csp);
    // A custom provider brings its own origins; without one the catalog's default applies.
    const connect = /UniformMapList\s*\.\s*connect\s*\(/.exec(all);
    let providerOrigins = null;
    for (const t of texts) {
      const m = /\bprovider\s*:\s*\{/.exec(t.text);
      if (!m) continue;
      const block = t.text.slice(m.index, m.index + 2000);
      providerOrigins = [...new Set([...block.matchAll(/https?:\/\/[^/"'`\s)]+/g)].map((u) => u[0]))];
      add(
        "map-provider",
        "note",
        t.rel,
        lineOf(t.text, m.index),
        providerOrigins.length
          ? `custom map provider: ${providerOrigins.join(", ")}`
          : "custom map provider with no literal URL; its origins could not be checked",
        "allow the provider's origins in connect-src and img-src and show its attribution",
      );
      break;
    }
    if (!connect)
      add(
        "map-provider",
        "warning",
        at.file,
        at.line,
        `${entry.id} markup is present but nothing calls ${entry.integration.global}`,
        entry.integration.initialization,
      );
    for (const t of texts) {
      for (const m of t.text.matchAll(/attributionControl\s*:\s*false/g))
        add(
          "map-attribution",
          "error",
          t.rel,
          lineOf(t.text, m.index),
          "the map's attribution control is turned off",
          "keep the provider's attribution visible",
        );
      for (const m of t.text.matchAll(
        /\.(?:maplibregl-ctrl-attrib|leaflet-control-attribution)[^{]*\{[^}]*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:[;\s}]|$))/g,
      ))
        add(
          "map-attribution",
          "error",
          t.rel,
          lineOf(t.text, m.index),
          "a style hides the map's attribution",
          "keep the provider's attribution visible",
        );
    }
    // The origins each directive must allow: the catalog's, with a custom provider's in place of the default.
    const needs = [];
    for (const directive of ["connect-src", "img-src", "worker-src"])
      for (const source of required.get(directive) || []) {
        const isProvider = /^https?:/.test(source);
        if (isProvider && providerOrigins) continue;
        needs.push({ directive, source });
      }
    if (providerOrigins)
      for (const origin of providerOrigins)
        for (const directive of ["connect-src", "img-src"]) needs.push({ directive, source: origin });
    const unique = new Map(needs.map((n) => [`${n.directive} ${n.source}`, n]));
    needs.length = 0;
    needs.push(...unique.values());
    // Policies found in the project: meta tags, header files and string literals that hold directives.
    const policies = [];
    for (const t of texts) {
      // Policies hold 'self' and the like, so they sit in double quotes or backticks.
      for (const m of t.text.matchAll(
        /"([^"]*\b(?:default|script|connect|img|worker)-src\b[^"]*)"|`([^`]*\b(?:default|script|connect|img|worker)-src\b[^`]*)`/g,
      ))
        policies.push({ file: t.rel, line: lineOf(t.text, m.index), text: m[1] ?? m[2] });
      if (/(^|\/)_headers$/.test(t.rel))
        for (const m of t.text.matchAll(/Content-Security-Policy:\s*(.+)/g))
          policies.push({ file: t.rel, line: lineOf(t.text, m.index), text: m[1] });
    }
    // A policy in an HTML page applies to that page only; one in a header file or server code applies to
    // every page. Only policies that reach a page carrying the map are checked.
    const mapFiles = new Set(texts.filter((t) => /data-u-map-list\b/.test(t.text)).map((t) => t.rel));
    const applicable = policies.filter((p) => !/\.html?$/i.test(p.file) || mapFiles.has(p.file));
    policies.length = 0;
    policies.push(...applicable);
    if (!policies.length)
      add(
        "map-csp",
        "note",
        at.file,
        at.line,
        "no Content-Security-Policy found in the scanned files; if one is set elsewhere, it must allow the map",
        entry.integration.csp,
      );
    for (const policy of policies) {
      const parsed = parsePolicy(policy.text);
      const lacking = needs.filter((n) => !allows(parsed, n.directive, n.source));
      const byDirective = new Map();
      for (const n of lacking)
        byDirective.set(n.directive, [...(byDirective.get(n.directive) || []), n.source]);
      for (const [directive, sources] of byDirective)
        add(
          "map-csp",
          "error",
          policy.file,
          policy.line,
          `${directive} does not allow ${sources.join(" ")}, which the map needs`,
          `add ${sources.join(" ")} to ${directive}`,
        );
    }
  }

  // Duplicate ids in markup files.
  for (const t of texts) {
    if (!/\.html?$/i.test(t.rel)) continue;
    const seen = new Map();
    for (const m of t.text.matchAll(/<[a-zA-Z][^>]*?\sid\s*=\s*["']([^"'{}$]+)["']/g)) {
      const id = m[1];
      const line = lineOf(t.text, m.index + m[0].length);
      if (seen.has(id))
        add(
          "duplicate-id",
          "error",
          t.rel,
          line,
          `id "${id}" is also used on line ${seen.get(id)}`,
          "make every id unique in the page",
        );
      else seen.set(id, line);
    }
  }

  // The kit's own entry in package.json, pinned to a version older than this command line.
  const pins = kitPins(texts, maps);
  for (const pin of pins)
    add(
      "package",
      "error",
      pin.file,
      pin.line,
      `${pin.name} is pinned to ${pin.version} (${pin.spec}), older than this command line (${pkg().version}); renamed names and files will not match what it installs`,
      bumpCommand(),
    );

  // Upgrading changes the default look: 1.0 starts in the neutral brand and follows the device's mode.
  const wasPre =
    pins.length > 0 ||
    kitCopies.some((k) => k.name !== pkg().name) ||
    findings.some((f) => ["old-name", "removed", "review", "removed-api", "moved-api"].includes(f.kind)) ||
    texts.some((t) => [...maps.packages.keys()].some((name) => t.text.includes(name)));
  const look = lookFinding(texts, wasPre);
  if (look) add("look", "warning", look.file, look.line, look.message, look.fix);

  findings.sort((a, b) => a.kind.localeCompare(b.kind) || a.file.localeCompare(b.file) || a.line - b.line);
  const summary = { errors: 0, warnings: 0, notes: 0, files: texts.length };
  for (const f of findings) summary[`${f.severity}s`]++;
  // The patterns the pages are attributed to (by their markers only).
  const patterns = usedEntries.filter((e) => e.kind === "pattern").map((e) => e.id);
  return { findings, summary, patterns };
}

export function printFindings({ findings, summary }, io) {
  const kinds = [...new Set(findings.map((f) => f.kind))].sort(
    (a, b) => Object.keys(GROUPS).indexOf(a) - Object.keys(GROUPS).indexOf(b),
  );
  for (const kind of kinds) {
    const group = findings.filter((f) => f.kind === kind);
    io.out(`\n${GROUPS[kind] || kind} (${group.length})`);
    for (const f of group) {
      io.out(`  ${f.severity.padEnd(7)} ${f.file}:${f.line}  ${f.message}`);
      if (f.fix) io.out(`          fix: ${f.fix}`);
    }
  }
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  io.out(
    `\n${plural(summary.errors, "error")}, ${plural(summary.warnings, "warning")}, ${plural(summary.notes, "note")} in ${plural(summary.files, "file")}. The scan ran locally; nothing was uploaded.`,
  );
}

export async function doctor(args, io) {
  const report = scan(args.positionals, { cwd: io.cwd, ignore: args.ignore });
  if (args.json) io.out(JSON.stringify({ version: catalog().version, ...report }, null, 2));
  else printFindings(report, io);
  return report.summary.errors ? 1 : 0;
}
