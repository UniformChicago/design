import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { registry, route } from "../../skills/format/scripts/route.mjs";
import { install, skillRoot } from "../../skills/format/scripts/install.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const withTemp = (run) => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-format-"));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("Format resolves host spellings and preserves target text as data", () => {
  for (const args of [
    ["/format:fix", "a page"],
    ["$format", "fix", "a page"],
    ["/format", "fix", "a page"],
    ["fix", "a page"],
  ]) {
    const result = route(args);
    assert.equal(result.name, "fix");
    assert.equal(result.target, "a page");
    assert.equal(result.effect, "edit");
  }
  assert.equal(route(["/format:review", "$(touch never)"]).target, "$(touch never)");
  assert.equal(route(["/format:review"]).effect, "report");
  assert.equal(route(["/format:explore"]).effect, "options");
  assert.equal(route(["/format:system"]).effect, "proposal");
  assert.equal(route(["/format:finish", "approved direction"]).reference, "references/finish.md");
  assert.equal(route(["/format", "improve", "the collection"]).command, "auto");
  assert.throws(() => route(["/format:unknown"]), /Unknown Format command/);
});

test("every Format operation has a resolving bundled instruction and unique name", () => {
  const names = registry.commands.map((entry) => entry.name);
  assert.equal(names.length, new Set(names).size);
  for (const entry of registry.commands) {
    const [file, anchor] = entry.reference.split("#");
    const text = readFileSync(join(skillRoot, file), "utf8");
    assert.ok(text.length > 100, entry.name);
    if (anchor) assert.ok(text.includes(`## ${anchor[0].toUpperCase()}${anchor.slice(1)}`), entry.name);
    assert.ok(["report", "edit", "options", "proposal"].includes(entry.effect));
  }
  assert.equal(install({ target: root, host: "both", link: true, check: true }).created, 0);
});

test("copied adapters are self-contained, idempotent and need no source checkout", () =>
  withTemp((dir) => {
    const target = join(dir, "project");
    const first = install({ target });
    assert.equal(first.created, registry.commands.length + 2);
    assert.equal(install({ target }).created, 0);
    const copied = join(target, ".agents/skills/format");
    const result = JSON.parse(
      execFileSync(process.execPath, [join(copied, "scripts/route.mjs"), "/format:states", "upload"], {
        cwd: dir,
        encoding: "utf8",
      }),
    );
    assert.equal(result.name, "states");
    assert.ok(existsSync(join(copied, result.reference.split("#")[0])));
    // Every portable instruction reference must survive a copy without the source checkout.
    const checkReferences = (dir) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = join(dir, entry.name);
        if (entry.isDirectory()) checkReferences(file);
        else if (entry.name.endsWith(".md")) {
          for (const [, href] of readFileSync(file, "utf8").matchAll(/\]\(([^)]+)\)/g)) {
            if (/^(?:[a-z]+:|#|\/)/i.test(href)) continue;
            const destination = resolve(dirname(file), href.split("#")[0]);
            assert.ok(!relative(copied, destination).startsWith(".."), `${file}: ${href}`);
            assert.ok(existsSync(destination), `${file}: ${href}`);
          }
        }
      }
    };
    checkReferences(copied);
    const other = join(dir, "other");
    execFileSync(
      process.execPath,
      [join(copied, "scripts/install.mjs"), "--target", other, "--host", "claude"],
      { cwd: dir },
    );
    assert.ok(existsSync(join(other, ".claude/commands/format/review.md")));
    assert.ok(!existsSync(join(other, ".agents")));
  }));

test("installer checks every conflict before writing and preserves modified instructions", () =>
  withTemp((dir) => {
    const target = join(dir, "project");
    const commandDir = join(target, ".claude/commands/format");
    mkdirSync(commandDir, { recursive: true });
    writeFileSync(join(commandDir, "copy.md"), "local instruction\n");
    assert.throws(() => install({ target }), /Refusing to overwrite/);
    assert.ok(!existsSync(join(target, ".agents")));
    assert.equal(readFileSync(join(commandDir, "copy.md"), "utf8"), "local instruction\n");
    assert.throws(() => install({ target: join(dir, "missing"), check: true }), /Missing Format adapters/);
    assert.ok(!existsSync(join(dir, "missing")));
    assert.throws(() => install({ target: skillRoot }), /outside the source/);
  }));

test("linked adapters track canonical source and reject redirected destination directories", () =>
  withTemp((dir) => {
    const target = join(dir, "project");
    install({ target, host: "codex", link: true });
    assert.equal(realpathSync(join(target, ".agents/skills/format")), realpathSync(skillRoot));
    assert.ok(!existsSync(join(target, ".claude")));
    const bad = join(dir, "redirected");
    mkdirSync(bad);
    symlinkSync(target, join(bad, ".claude"), "dir");
    assert.throws(() => install({ target: bad }), /Invalid destination parent/);
    assert.ok(!existsSync(join(bad, ".agents")));
  }));
