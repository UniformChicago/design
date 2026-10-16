// design add <id> [--write file] [--cdn] [--json]   |   design add --list
// Prints a catalog entry's markup and what it needs, straight from dist/catalog.json.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { cdn, distFile, entries, parseDependency } from "./kit.mjs";
import { UsageError } from "./theme.mjs";

// <link>/<script> lines for files, from a folder ("uniform/") or from the CDN manifest with SRI.
export function includeLines(files, { mode = "local", base = "uniform/" } = {}) {
  const manifest = cdn().files;
  return files.map((file) => {
    if (mode === "cdn" && manifest[file]) return manifest[file].html;
    const href = `${base}${file}`;
    if (file.endsWith(".css")) return `<link rel="stylesheet" href="${href}" />`;
    if (file.endsWith(".mjs") || manifest[file]?.type === "module")
      return `<script type="module" src="${href}"></script>`;
    return `<script src="${href}" defer></script>`;
  });
}

// The catalog names the exact behavior files an entry needs: behaviors/core.js and one behaviors/<part>.js per
// part. A page that needs so many parts that together they weigh as much as interactions.js (every part in
// one file) loads that one file instead, in the core's place: fewer requests for the same bytes.
const gzipOf = (file) => gzipSync(readFileSync(distFile(file))).length;
export function behaviorFiles(files) {
  const split = files.filter((file) => /^behaviors\/[a-z][a-z0-9-]*\.js$/.test(file));
  if (!split.length || !existsSync(distFile("interactions.js"))) return files;
  const total = split.reduce((sum, file) => sum + gzipOf(file), 0);
  if (total < gzipOf("interactions.js")) return files;
  const at = files.indexOf(split[0]);
  const rest = files.filter((file) => !split.includes(file));
  rest.splice(at, 0, "interactions.js");
  return rest;
}

export function findEntry(id) {
  const all = entries().filter((e) => e.kind !== "foundation" || e.markup);
  const entry = all.find((e) => e.id === id);
  if (entry) return entry;
  const close = all
    .map((e) => e.id)
    .filter((other) => other.includes(id) || id.includes(other) || other.split("-")[0] === id.split("-")[0]);
  throw new UsageError(
    `No component or pattern "${id}".${close.length ? ` Did you mean ${close.join(", ")}?` : ""} Run "add --list".`,
  );
}

export async function add(args, io) {
  if (args.list) {
    for (const kind of ["component", "pattern"]) {
      io.out(`${kind === "component" ? "Components" : "Patterns"}:`);
      for (const e of entries().filter((x) => x.kind === kind))
        io.out(`  ${e.id.padEnd(24)} ${e.title} (${e.maturity}${e.module ? `, ${e.module}` : ""})`);
    }
    return 0;
  }
  const [id] = args.positionals;
  if (!id) throw new UsageError('add needs an id; "add --list" lists them');
  const entry = findEntry(id);
  const deps = (entry.dependencies || []).map(parseDependency);
  const files = deps.filter((d) => d.type === "file");
  const integration = entry.integration;
  if (args.json) {
    io.out(
      JSON.stringify(
        {
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          maturity: entry.maturity,
          dependencies: entry.dependencies || [],
          integration: integration || null,
          requirements: entry.requirements || [],
          markup: entry.markup || "",
        },
        null,
        2,
      ),
    );
    return 0;
  }
  const mode = args.cdn ? "cdn" : "local";
  const always = behaviorFiles(files.filter((f) => !f.condition).map((f) => f.file));
  const say = args.write ? io.out : io.err;
  say(`${entry.title} (${entry.id}, ${entry.kind}, ${entry.maturity})`);
  say(`  ${entry.purpose}`);
  if (always.length) {
    // Modules and workers are loaded by script, not by a tag.
    const tags = integration
      ? always.filter((f) => !(integration.modules || []).concat(integration.workers || []).includes(f))
      : always;
    say(
      `\nLoad${mode === "cdn" ? " (jsDelivr with SRI)" : " (from the folder that holds the kit's dist files)"}:`,
    );
    for (const line of includeLines(tags, { mode })) say(`  ${line}`);
  }
  for (const f of files.filter((x) => x.condition)) say(`  optional: ${f.file} (${f.condition})`);
  if (files.some((f) => f.file === "behaviors/core.js"))
    say("  (or interactions.js: every behavior in one file, in place of the behaviors/ files)");
  for (const d of deps.filter((x) => x.type === "call")) say(`\nThen call: ${d.call}`);
  if (integration) {
    if (integration.modules?.length) say(`\nModules: ${integration.modules.join(", ")}`);
    if (integration.workers?.length)
      say(`Workers: ${integration.workers.join(", ")} (same origin as the page)`);
    if (integration.initialization) say(`Start:   ${integration.initialization}`);
    if (integration.lifecycle) say(`Later:   ${integration.lifecycle}`);
    if (integration.csp) say(`CSP:     ${integration.csp}`);
  }
  if (entry.requirements?.length) {
    say("\nRequirements:");
    for (const r of entry.requirements) say(`  - ${r}`);
  }
  if (!entry.markup) {
    say("\nThis entry has no markup of its own.");
    return 0;
  }
  if (args.write) {
    const path = resolve(io.cwd, args.write);
    if (existsSync(path) && !args.force)
      throw new UsageError(`${args.write} exists; pass --force to replace it`);
    writeFileSync(path, entry.markup);
    io.out(`\nWrote the markup to ${args.write}`);
  } else {
    io.err("\nMarkup:");
    io.out(entry.markup.replace(/\n?$/, ""));
  }
  return 0;
}
