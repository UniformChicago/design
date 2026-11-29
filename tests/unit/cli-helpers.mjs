// Shared helpers for the command-line tests: an in-process runner with captured output, temp folders and
// file fixtures.
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { main } from "../../cli/main.mjs";

export async function run(argv, cwd) {
  const out = [];
  const err = [];
  const code = await main(argv, { cwd, out: (t) => out.push(t), err: (t) => err.push(t) });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

export const temp = (prefix = "uniform-cli-") => mkdtempSync(join(tmpdir(), prefix));

export function files(root, map) {
  for (const [path, text] of Object.entries(map)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
