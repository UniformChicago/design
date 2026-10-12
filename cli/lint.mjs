// design lint [files or folders…]
// The kit's design lint (dist/lint.mjs): unknown classes and tokens, inline styles, literal colors, button
// types, field labels, glass placement and chart honesty. scripts/lint-design.mjs runs this same code.
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { catalog, lint as loadLint } from "./kit.mjs";
import { collect } from "./files.mjs";
import { UsageError } from "./theme.mjs";

const LINTED = /\.(html?|css|astro|svelte|vue|jsx|tsx)$/i;

export async function lintFiles(paths, io) {
  const { lintDesign } = await loadLint();
  const files = [];
  for (const path of paths.length ? paths : ["."]) {
    const abs = resolve(io.cwd, path);
    let stat;
    try {
      stat = statSync(abs);
    } catch {
      throw new UsageError(`${path}: no such file or folder`);
    }
    if (stat.isDirectory())
      files.push(
        ...collect([path], { cwd: io.cwd })
          .files.filter((f) => LINTED.test(f.path))
          .map((f) => f.rel),
      );
    else files.push(path);
  }
  let count = 0;
  for (const file of files) {
    const findings = lintDesign(readFileSync(resolve(io.cwd, file), "utf8"), catalog());
    for (const finding of findings) io.err(`${file}:${finding.line} [${finding.rule}] ${finding.message}`);
    count += findings.length;
  }
  return { files: files.length, findings: count };
}

export async function lint(args, io) {
  const { files, findings } = await lintFiles(args.positionals, io);
  if (findings) {
    io.err(`\n${findings} finding${findings === 1 ? "" : "s"} in ${files} file${files === 1 ? "" : "s"}.`);
    return 1;
  }
  io.out(
    `Focused design checks passed (${files} file${files === 1 ? "" : "s"}). Run browser and accessibility tests separately.`,
  );
  return 0;
}
