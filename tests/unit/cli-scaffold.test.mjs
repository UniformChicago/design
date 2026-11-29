// The scaffold class: every `design init` variant, run in a folder OUTSIDE the repository, must produce a
// project with zero missing local references and a map that reads its records with the kit's own reader.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { run, temp } from "./cli-helpers.mjs";
import { lintDesign } from "../../dist/lint.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const STATE = "1.harbor.1b6a8a..c8402a..f";

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|$)/i;

// Every local reference a generated file makes: { file, ref } with the reference as written.
export function localRefs(dir) {
  const refs = [];
  const add = (file, ref) => {
    ref = ref.trim();
    if (external.test(ref)) return;
    refs.push({ file, ref });
  };
  for (const file of walk(dir)) {
    if (!/\.(html|css|m?js|svg)$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    const rel = relative(dir, file);
    if (file.endsWith(".html")) {
      for (const m of text.matchAll(/<[a-z][^>]*>/gi)) {
        const tag = m[0];
        for (const a of tag.matchAll(/\s(?:src|href|poster|data-src|data-poster)\s*=\s*"([^"]*)"/g))
          add(rel, a[1]);
        for (const a of tag.matchAll(/\ssrcset\s*=\s*"([^"]*)"/g))
          for (const part of a[1].split(",")) if (part.trim()) add(rel, part.trim().split(/\s+/)[0]);
      }
    }
    if (/\.(html|css)$/.test(file))
      for (const m of text.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)|@import\s+["']([^"']+)["']/g))
        add(rel, m[2] || m[3]);
    if (/\.m?js$/.test(file)) {
      for (const m of text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) add(rel, m[1]);
      for (const m of text.matchAll(/new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url/g)) add(rel, m[1]);
    }
  }
  return refs;
}

export function missingRefs(dir) {
  const missing = [];
  for (const { file, ref } of localRefs(dir)) {
    const clean = decodeURI(ref.replace(/[?#].*$/, ""));
    if (!clean) continue;
    const target = clean.startsWith("/")
      ? resolve("/", `.${clean}`)
      : resolve(dirname(join(dir, file)), clean);
    const inside = target === dir || target.startsWith(dir + sep);
    if (clean.startsWith("/") || !inside || !existsSync(target)) missing.push(`${file} -> ${ref}`);
  }
  return missing;
}

// Every variant the command advertises. --astro is advertised but not implemented (it exits 2).
const VARIANTS = [
  ["plain", []],
  ["--html", ["--html"]],
  ["--local", ["--local"]],
  ["--cdn", ["--cdn"]],
  ["--theme", ["--theme", STATE]],
  ["--assets", ["--assets", "kit/files"]],
  ["--map", ["--map"]],
  ["--map --cdn", ["--map", "--cdn"]],
  ["--map --theme", ["--map", "--theme", STATE]],
  ["--map --assets", ["--map", "--assets", "static/uniform"]],
  ["--existing", ["--existing", "--assets", "public/kit"]],
  ["--existing --map", ["--existing", "--map", "--assets", "public/kit"]],
];

test("the scaffold folder is outside the repository", () => {
  assert.ok(!resolve(temp()).startsWith(ROOT));
  assert.ok(resolve(temp()).startsWith(resolve(tmpdir())));
});

for (const [name, flags] of VARIANTS) {
  test(`init ${name} outside the repo has zero missing local references`, async () => {
    const cwd = temp();
    const result = await run(["init", "app", ...flags], cwd);
    assert.equal(result.code, 0, result.err);
    const dir = join(cwd, "app");
    const missing = missingRefs(dir);
    assert.deepEqual(missing, [], `${missing.length} missing:\n${missing.join("\n")}`);
    const doctor = await run(["doctor", "app", "--json"], cwd);
    const report = JSON.parse(doctor.out);
    assert.deepEqual(
      report.findings.filter((f) => f.kind === "missing-resource"),
      [],
    );
  });
}

test("init --astro scaffolds the clean Astro starter project", async () => {
  const cwd = temp();
  const result = await run(["init", "app", "--astro"], cwd);
  assert.equal(result.code, 0, result.err);
  assert.ok(existsSync(join(cwd, "app/package.json")));
  assert.ok(existsSync(join(cwd, "app/astro.config.mjs")));
  assert.ok(existsSync(join(cwd, "app/src/layouts/Layout.astro")));
  assert.ok(existsSync(join(cwd, "app/src/pages/index.astro")));
  assert.ok(existsSync(join(cwd, "app/README.md")));
});

test("doctor reports a deleted local image as a missing-resource finding", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "app", "--map"], cwd)).code, 0);
  const dir = join(cwd, "app");
  // An adopter adds a photo, then deletes the file: doctor names it.
  const photo = join(dir, "photos/kitchen.jpg");
  mkdirSync(dirname(photo), { recursive: true });
  writeFileSync(photo, "x");
  const page = join(dir, "index.html");
  writeFileSync(
    page,
    readFileSync(page, "utf8").replace("</main>", '<img src="photos/kitchen.jpg" alt="" /></main>'),
  );
  assert.deepEqual(missingRefs(dir), []);
  unlinkSync(photo);
  const doctor = await run(["doctor", "app", "--json"], cwd);
  const report = JSON.parse(doctor.out);
  const found = report.findings.filter((f) => f.kind === "missing-resource");
  assert.ok(found.length >= 1, JSON.stringify(report.findings, null, 1));
  assert.match(found[0].message, /photos\/kitchen\.jpg/);
  assert.equal(found[0].severity, "error");
  assert.equal(doctor.code, 1);
  rmSync(cwd, { recursive: true, force: true });
});

// Runs the shipped reader (UniformMapList.readRecords) on the cards of the scaffold's page.
async function scaffoldRecords(html) {
  const vm = await import("node:vm");
  const context = vm.createContext({ console, location: { search: "" } });
  vm.runInContext(readFileSync(join(ROOT, "dist/map-list.js"), "utf8"), context);
  const starts = [...html.matchAll(/<[a-z][^>]*\sdata-u-record="[^"]+"[^>]*>/g)];
  const cards = starts.map((m, i) => {
    const attrs = Object.fromEntries([...m[0].matchAll(/\s([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]));
    const region = html.slice(m.index, starts[i + 1]?.index ?? html.length);
    return {
      dataset: { uRecord: attrs["data-u-record"] },
      getAttribute: (name) => attrs[name] ?? null,
      hasAttribute: (name) => name in attrs,
      querySelector(selector) {
        const hits = selector
          .split(",")
          .map((s) => s.trim())
          .map((s) => {
            const pattern = s.startsWith(".")
              ? new RegExp(`<(\\w+)[^>]*class="[^"]*\\b${s.slice(1)}\\b[^"]*"[^>]*>([\\s\\S]*?)</\\1>`)
              : new RegExp(`<(${s})\\b[^>]*>([\\s\\S]*?)</\\1>`);
            return pattern.exec(region);
          })
          .filter(Boolean)
          .sort((a, b) => a.index - b.index);
        return hits[0] ? { textContent: hits[0][2].replace(/<[^>]*>/g, "") } : null;
      },
    };
  });
  return context.UniformMapList.readRecords({ querySelectorAll: () => cards });
}

test("the map boot module uses the kit's record reader, and the scaffold's markers carry prices", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "app", "--map"], cwd)).code, 0);
  const boot = readFileSync(join(cwd, "app/app.js"), "utf8");
  assert.match(boot, /UniformMapList\.connect\(root, \{ maplibre \}\)/);
  assert.doesNotMatch(
    boot,
    /data-u-record|querySelector\("(?:h2|strong)"|\bstrong\b|\brecords\b\s*[,}]/,
    "no custom reader",
  );
  const records = await scaffoldRecords(readFileSync(join(cwd, "app/index.html"), "utf8"));
  assert.ok(records.length >= 5, "the scaffold has sample records");
  for (const record of records) {
    assert.equal(typeof record.price, "number", `${record.id} carries a price`);
    assert.ok(record.price > 0);
    assert.ok(record.title && record.label, record.id);
    assert.ok(Array.isArray(record.location), `${record.id} has a location`);
  }
});

test("plain init writes one coherent starter, not a state showcase", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "app"], cwd)).code, 0);
  const page = readFileSync(join(cwd, "app/index.html"), "utf8");
  const catalog = JSON.parse(readFileSync(join(ROOT, "dist/catalog.json"), "utf8"));
  assert.deepEqual(lintDesign(page, catalog), []);
  assert.doesNotMatch(page, /Saving…|aria-busy|\sdisabled\b|Delete draft|buttons-status/);
  assert.match(page, /Draftline/);
  // Every in-page link lands on an element of the page, and the page needs no script.
  for (const [, id] of page.matchAll(/href="#([\w-]+)"/g)) assert.match(page, new RegExp(`id="${id}"`), id);
  assert.doesNotMatch(page, /<script/);
  assert.match(page, /<form[^>]*>[\s\S]*type="submit"/);
});

test("init --map ships no sample photos and every card carries one labelled placeholder", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "app", "--map"], cwd)).code, 0);
  const dir = join(cwd, "app");
  assert.deepEqual(
    walk(dir).filter((f) => /\.(webp|jpe?g|png|mp4)$/i.test(f)),
    [],
    "no photo files",
  );
  const page = readFileSync(join(dir, "index.html"), "utf8");
  const cards = page.match(/<article[^>]*data-u-record/g).length;
  for (const [card] of page.matchAll(/<article[\s\S]*?<\/article>/g))
    assert.doesNotMatch(card, /<img\b/, "no card image until the adopter adds one");
  assert.doesNotMatch(page, /data:|media\/|AI-generated/);
  assert.equal(page.match(/<span>Add listing photo<\/span>/g).length, cards);
  assert.equal(page.match(/<svg class="u-card__placeholder-art"[^>]*aria-hidden="true"/g).length, cards);
  assert.match(page, /<!--[\s\S]*?data-u-photos[\s\S]*?-->/, "a comment shows where the image URLs go");
  assert.match(page, /<!--[\s\S]*?\bsrc\b[\s\S]*?-->/);
});
