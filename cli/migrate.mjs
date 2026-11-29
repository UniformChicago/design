// design migrate [paths…] [--write] [--check] [--ignore <glob>]…
// Upgrades a project from 0.3.x with dist/renames.json. A dry run prints a unified diff; --write applies it
// and then runs doctor.
import { writeFileSync } from "node:fs";
import { collect, readText } from "./files.mjs";
import { prepare, rewrite } from "./rewrite.mjs";
import { unifiedDiff } from "./diff.mjs";
import { knownBlocks, pkg, renames } from "./kit.mjs";

const pkgName = () => pkg().name;
import { bumpCommand, kitPins, lookFinding, scan, printFindings } from "./doctor.mjs";

const NOUNS = {
  class: ["class", "classes"],
  attribute: ["attribute", "attributes"],
  property: ["custom property", "custom properties"],
  package: ["package name", "package names"],
  file: ["file path", "file paths"],
};

export function plan(paths, { cwd, ignore = [] }) {
  const maps = prepare(renames(), { blocks: [...knownBlocks()] });
  const { files, kitCopies, skipped } = collect(paths, { cwd, ignore });
  const kitDirs = kitCopies.map((k) => k.path);
  const results = [];
  const texts = [];
  const unreadable = [];
  for (const file of files) {
    const text = readText(file.path);
    if (text === null) {
      unreadable.push(file);
      continue;
    }
    const result = rewrite(text, file.rel, maps, { abs: file.path, kitDirs });
    texts.push({ ...file, text: result.text });
    if (result.text !== text || result.notes.length) results.push({ ...file, before: text, ...result });
  }
  return { results, kitCopies, skipped, unreadable, texts, maps, scanned: files.length };
}

export async function migrate(args, io) {
  const { results, kitCopies, skipped, unreadable, texts, maps, scanned } = plan(args.positionals, {
    cwd: io.cwd,
    ignore: args.ignore,
  });
  const changed = results.filter((r) => r.text !== r.before);
  let lines = 0;
  if (!args.write) {
    for (const r of changed) {
      const diff = unifiedDiff(r.rel, r.before, r.text);
      lines += diff.added;
      io.out(diff.text);
    }
  } else {
    for (const r of changed) {
      writeFileSync(r.path, r.text);
      lines += unifiedDiff(r.rel, r.before, r.text).added;
    }
  }
  const counts = {};
  for (const r of changed) for (const c of r.changes) counts[c.type] = (counts[c.type] || 0) + 1;
  const summary = Object.entries(counts)
    .map(([type, n]) => `${n} ${NOUNS[type][n === 1 ? 0 : 1]}`)
    .join(", ");
  const notes = results.flatMap((r) => r.notes.map((n) => ({ ...n, rel: r.rel })));
  if (notes.length) {
    io.err(`\nNot changed (${notes.length}):`);
    for (const n of notes) io.err(`  ${n.rel}:${n.line}  [${n.type}] ${n.message}`);
  }
  for (const k of kitCopies)
    io.err(
      `\nSkipped ${k.rel}/: a copy of the kit's files (${k.name}). Replace it with the 1.0 dist/ files rather than rewriting it.`,
    );
  for (const f of unreadable)
    io.err(`\nSkipped ${f.rel}: binary or not valid UTF-8, so it is never rewritten.`);
  for (const f of skipped) io.err(`\nSkipped ${f.rel}: ${f.reason}.`);
  // A renamed dependency still pointing at an older release installs the old names.
  const pins = kitPins(texts, maps);
  for (const pin of pins)
    io.err(
      `\n${pin.file}:${pin.line}: ${pin.name} still points at ${pin.version} (${pin.spec}). Install this release:\n  ${bumpCommand()}`,
    );
  const look = lookFinding(
    texts,
    changed.length > 0 || notes.length > 0 || pins.length > 0 || kitCopies.some((k) => k.name !== pkgName()),
  );
  if (look) io.err(`\n${look.file}:${look.line}: ${look.message}.\n  Fix: ${look.fix}.`);
  const verb = args.write ? "Changed" : "Would change";
  io.err(
    `\n${verb} ${lines} line${lines === 1 ? "" : "s"} in ${changed.length} of ${scanned} file${scanned === 1 ? "" : "s"}${
      summary ? ` (${summary})` : ""
    }.`,
  );
  if (!args.write) {
    if (changed.length) io.err("Dry run: nothing was written. Run again with --write to apply.");
    return args.check && changed.length ? 1 : 0;
  }
  // After a write, doctor lists what is left.
  const report = scan(args.positionals, { cwd: io.cwd, ignore: args.ignore });
  io.err("\nDoctor after migrate:");
  printFindings(report, { ...io, out: io.err });
  return 0;
}
