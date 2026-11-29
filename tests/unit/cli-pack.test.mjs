// The command line from the release tarball: packed by scripts/pack.mjs, run with npx in an empty folder,
// offline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { packRelease } from "../../scripts/pack.mjs";
import { temp } from "./cli-helpers.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

test("npx runs the packed tarball offline: --version and init", () => {
  const out = temp("uniform-cli-pack-");
  const work = temp("uniform-cli-npx-");
  try {
    const { tarballName } = packRelease({ outDir: out });
    const tarball = `file:${join(out, tarballName)}`;
    const env = {
      ...process.env,
      npm_config_cache: join(work, ".npm-cache"),
      npm_config_update_notifier: "false",
    };
    const npx = (...args) =>
      execFileSync("npx", ["--yes", "--offline", tarball, ...args], { cwd: work, env, encoding: "utf8" });
    assert.equal(npx("--version").trim(), pkg.version);
    const started = performance.now();
    const log = npx("init", "page", "--map", "--theme", "1.harbor.1b6a8a..c8402a..f");
    const seconds = (performance.now() - started) / 1000;
    assert.match(log, /Created page/);
    assert.ok(existsSync(join(work, "page/index.html")));
    assert.ok(existsSync(join(work, "page/uniform/harbor.css")));
    assert.ok(existsSync(join(work, "page/uniform/vendor/maplibre/maplibre-gl-worker.mjs")));
    assert.ok(seconds < 60, `init took ${seconds}s`);
  } finally {
    rmSync(out, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test("the npm tarball ships no sample photos, panoramas or tour clips", () => {
  const out = execFileSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const files = JSON.parse(out)[0].files.map((f) => f.path);
  const entries = JSON.parse(out)[0].files;
  assert.deepEqual(
    files.filter((path) =>
      /(^|\/)(\.data|\.astro|node_modules|backups|update-backups)\/|\.sqlite(?:-|$)|^starter\/(dist|public\/uniform)\//.test(
        path,
      ),
    ),
    [],
  );
  assert.ok(
    entries.filter((f) => f.path.startsWith("server/")).reduce((sum, f) => sum + f.size, 0) <= 65536,
    "optional Node service and migration tools stay below 64 KiB unpacked",
  );
  assert.ok(
    entries.filter((f) => f.path.startsWith("starter/")).reduce((sum, f) => sum + f.size, 0) <= 81920,
    "starter stays below 80 KiB unpacked",
  );
  assert.ok(files.length > 100, "the file list was read");
  for (const path of [
    "skills/format/SKILL.md",
    "skills/component-demo/SKILL.md",
    "skills/component-demo/agents/openai.yaml",
    "skills/component-demo/references/uniform.md",
    "skills/format/commands.json",
    "skills/format/scripts/install.mjs",
    "skills/format/references/system.md",
  ])
    assert.ok(files.includes(path), `Format package contains ${path}`);
  assert.deepEqual(
    files.filter((f) => /(^|\/)(site|media)\//.test(f) || /\.(webp|jpe?g|mp4|webm|mov)$/i.test(f)),
    [],
  );
});

// The README is read from the installed package too (agents read node_modules): every relative link in it
// resolves to a file in the tarball, and anything the package does not ship is an absolute repository link.
test("every relative link in the packaged README resolves inside the tarball", () => {
  const out = execFileSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const files = JSON.parse(out)[0].files.map((f) => f.path);
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const relative = [...readme.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)]
    .map((m) => m[1])
    .filter((link) => !/^(https?:|mailto:)/.test(link))
    .map((link) => link.replace(/^\.\//, ""));
  const missing = relative.filter(
    (path) => !files.includes(path) && !files.some((file) => file.startsWith(path.replace(/\/$/, "") + "/")),
  );
  assert.deepEqual(missing, []);
});
