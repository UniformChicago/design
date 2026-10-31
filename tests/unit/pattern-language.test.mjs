// The catalog as a pattern language: every fragment carries the guidance fields, except the entries on
// catalog/pattern-language-todo.json, a list that can only shrink.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { loadCatalog } from "../../build/catalog.mjs";
import {
  KINDS,
  incompleteFields,
  loadTodo,
  patternLanguageProblems,
  deriveContainedBy,
  guidanceMarkdown,
} from "../../build/pattern-language.mjs";

const ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const source = loadCatalog(ROOT);
const entries = KINDS.flatMap((k) => source[k]);
const todo = loadTodo(ROOT);
const COMPLETE = ["card", "dialog", "field", "status", "map-list", "layout"];

// The list when the fields were introduced. A listed id must come from here, so the list cannot grow.
const BASELINE = JSON.parse(
  '["activity","application-shell","atmosphere","base","brand-dot","breadcrumbs","button","calculator","carousel","charts","choice","combobox","component-states","context-menu","date","empty","facts","feedback","file","gallery","glass","hotspots","icon","identity","map-preview","matrix","multi-step-intake","navbar","navigation","pagination","panel","popover","progress","property","property-detail","reset","review","search","searchable-collection","segmented","select","sheet","site-shell","skeleton","slider","stats","status-dashboard","switch","table","tabs","theme","toast","tooltip","tour","type","utilities","viewer"]',
);

test("the allowlist matches the incomplete entries exactly, so a new entry without the fields fails", () => {
  const incomplete = entries.filter((e) => incompleteFields(e).length).map((e) => e.id);
  assert.deepEqual([...todo].sort(), incomplete.sort());
  assert.deepEqual(patternLanguageProblems(source, todo), []);
});

test("the allowlist can only shrink", () => {
  assert.ok(todo.length <= BASELINE.length);
  for (const id of todo) assert.ok(BASELINE.includes(id), `${id} was never on the list`);
  assert.equal(new Set(todo).size, todo.length, "no duplicates");
});

test("an entry added without the fields is reported, and so is a complete entry left on the list", () => {
  const fresh = { id: "fresh", title: "Fresh" };
  const added = { ...source, components: [...source.components, fresh] };
  assert.ok(
    patternLanguageProblems(added, todo).some((p) => p.includes("fresh.json") && p.includes("missing")),
  );
  assert.ok(
    patternLanguageProblems(source, [...todo, "card"]).some(
      (p) => p.includes("remove") && p.includes("card"),
    ),
  );
  assert.ok(patternLanguageProblems(source, [...todo, "nope"]).some((p) => p.includes('"nope"')));
});

test("the six example entries carry every field in plain words", () => {
  for (const id of COMPLETE) {
    const e = entries.find((x) => x.id === id);
    assert.deepEqual(incompleteFields(e), [], id);
    assert.ok(!todo.includes(id), id);
    assert.ok(e.useInstead.length > 0, `${id} names an alternative`);
    assert.ok(e.forces.length >= 2 && e.whenNotToUse.length >= 2, id);
    assert.match(e.useWhen, /\.$/, `${id}: one sentence`);
  }
});

test("every useInstead and relationships id exists", () => {
  const ids = new Set(entries.map((e) => e.id));
  for (const e of entries) {
    for (const a of e.useInstead ?? []) {
      assert.ok(ids.has(a.id), `${e.id}: useInstead ${a.id}`);
      assert.notEqual(a.id, e.id);
      assert.ok(a.when?.trim(), `${e.id}: useInstead ${a.id} says when`);
    }
    for (const id of e.relationships?.contains ?? []) assert.ok(ids.has(id), `${e.id}: relationship ${id}`);
  }
});

test("fragments store only contains; the build derives containedBy for every entry", () => {
  for (const e of entries)
    assert.ok(!("containedBy" in (e.relationships ?? {})), `${e.id} stores containedBy`);
  const derived = deriveContainedBy(structuredClone(source));
  const all = KINDS.flatMap((k) => derived[k]);
  const byId = new Map(all.map((e) => [e.id, e]));
  let checked = 0;
  for (const e of all)
    for (const id of e.relationships?.contains ?? []) {
      assert.ok(byId.get(id).relationships.containedBy.includes(e.id), `${e.id} contains ${id}`);
      checked++;
    }
  for (const e of all)
    for (const id of e.relationships?.containedBy ?? [])
      assert.ok(byId.get(id).relationships.contains.includes(e.id), `${e.id} is held by ${id}`);
  assert.ok(checked > 0);
  assert.ok(byId.get("card").relationships.containedBy.includes("map-list"));
  // And a stored containedBy is rejected.
  const stored = structuredClone(source);
  stored.components.find((c) => c.id === "card").relationships.containedBy = ["layout"];
  assert.ok(
    patternLanguageProblems(stored, todo).some((p) => p.includes("card.json") && p.includes("derived")),
  );
});

test("a bad id in useInstead or relationships fails", () => {
  const bad = structuredClone(source);
  bad.components.find((c) => c.id === "dialog").useInstead.push({ id: "ghost", when: "never" });
  bad.components.find((c) => c.id === "dialog").relationships.contains.push("ghost");
  const problems = patternLanguageProblems(bad, todo);
  assert.ok(problems.some((p) => p.includes("useInstead") && p.includes("ghost")));
  assert.ok(problems.some((p) => p.includes("relationships.contains") && p.includes("ghost")));
});

test("the schema is documented in the contract and the version moved", () => {
  const meta = JSON.parse(readFileSync(`${ROOT}/catalog/meta.json`, "utf8"));
  assert.equal(meta.schemaVersion, "1.1.0");
  for (const f of ["useWhen", "useInstead", "context", "forces", "relationships", "whenNotToUse"])
    assert.ok(meta.patternLanguage[f], f);
  assert.ok(
    !existsSync(`${ROOT}/build/docs-guide.mjs`),
    "the docs guide is retired: fragments are the source",
  );
  assert.ok(readFileSync(`${ROOT}/docs/catalog-schema.md`, "utf8").includes("whenNotToUse"));
});

test("llms files, the agent contract and the skill references carry the fields", () => {
  const card = entries.find((e) => e.id === "card");
  const held = deriveContainedBy(structuredClone(source)).components.find((e) => e.id === "card");
  const md = guidanceMarkdown(held, (n) => "#".repeat(n)).join("\n");
  for (const heading of [
    "Use when",
    "Use instead",
    "Where it lives",
    "What it balances",
    "Contains",
    "Used inside",
  ])
    assert.ok(md.includes(heading), heading);
  for (const path of [
    "dist/llms/components/card.md",
    "dist/llms-full.txt",
    "dist/agent-contract.md",
    "skills/uniform-design/references/components/card.md",
  ]) {
    if (!existsSync(`${ROOT}/${path}`)) continue;
    const text = readFileSync(`${ROOT}/${path}`, "utf8");
    assert.ok(text.includes(card.useWhen), `${path}: use when`);
    assert.ok(text.includes(card.whenNotToUse[0]), `${path}: when not to use`);
  }
  const foundation = readFileSync(`${ROOT}/dist/llms/foundations/layout.md`, "utf8");
  assert.ok(foundation.includes("When not to use it"));
});
